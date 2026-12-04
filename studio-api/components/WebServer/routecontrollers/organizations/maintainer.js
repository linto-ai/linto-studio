const debug = require("debug")(
  "linto:components:WebServer:routecontrollers:organizations:maintainer",
)
const model = require(`${process.cwd()}/lib/mongodb/models`)

const Mailing = require(`${process.cwd()}/lib/mailer/mailing`)

const orgaUtility = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)

const {
  OrganizationError,
  OrganizationUnsupportedMediaType,
  OrganizationForbidden,
  OrganizationNotFound,
} = require(
  `${process.cwd()}/components/WebServer/error/exception/organization`,
)

const { ConversationError, ConversationNotFound } = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)

const { UserNotFound } = require(
  `${process.cwd()}/components/WebServer/error/exception/users`,
)

const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const saas = require(`${process.cwd()}/lib/saas`)

const { ObjectId } = require("mongodb")
const { requireParam } = require(`${process.cwd()}/lib/utility/requireParam`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)

// The user search returns no address: a member picked there comes by id
async function inviteeEmail(body) {
  if (!body.userId) {
    requireParam(body.email, OrganizationUnsupportedMediaType)
    return body.email
  }
  if (!ObjectId.isValid(body.userId)) throw new UserNotFound()
  const user = throwIfError(await model.users.getById(body.userId))
  if (user.length !== 1 || !user[0].email) throw new UserNotFound()
  return user[0].email
}

async function addUserInOrganization(req, res, next) {
  try {
    requireParam(req.body.role, OrganizationUnsupportedMediaType)

    if (isNaN(req.body.role) && ROLES.checkValue(req.body.role))
      throw new OrganizationUnsupportedMediaType("Role value is not valid")
    if (ROLES.canGiveAccess(req.body.role, req.userRole))
      throw new OrganizationForbidden()

    const email = await inviteeEmail(req.body)

    let organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length === 0) throw new OrganizationNotFound()
    else organization = organization[0]

    await saas.enforceSeats(organization, { toRole: parseInt(req.body.role) })

    const sharedUser = await model.users.getById(req.payload.data.userId)
    const userId = await orgaUtility.inviteMemberByEmail({
      organization,
      email,
      role: req.body.role,
      inviterEmail: sharedUser[0].email,
      origin: req,
    })

    const conversations = await model.conversations.getSharedConvFromOrga(
      req.params.organizationId,
      userId,
    )
    conversations.map(async (conv) => {
      conv.sharedWithUsers = conv.sharedWithUsers.filter(
        (u) => u.userId !== userId,
      )
      await model.conversations.update(conv)
    })

    res.status(201).send({
      message:
        (req.body.email || "User") + " has been added to the organization",
    })
  } catch (err) {
    next(err)
  }
}

async function updateUserFromOrganization(req, res, next) {
  try {
    requireParam(req.body.userId, OrganizationUnsupportedMediaType)
    requireParam(req.body.role, OrganizationUnsupportedMediaType)

    if (isNaN(req.body.role) && ROLES.checkValue(req.body.role))
      throw new OrganizationUnsupportedMediaType("Role value is not valid")
    if (ROLES.canGiveAccess(req.body.role, req.userRole))
      throw new OrganizationForbidden()

    let organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length === 0) throw new OrganizationNotFound()
    else organization = organization[0]

    const userRole = parseInt(req.body.role)

    const current = organization.users.find(
      (oUser) => oUser.userId === req.body.userId,
    )
    if (!current)
      throw new OrganizationError(
        "User is not part of the " + organization.name,
      )
    // Update role need to be lower or equal than my current role
    if (!ROLES.hasRoleAccess(req.userRole, current.role))
      throw new OrganizationForbidden()
    const fromRole = current.role
    // Seats are counted on the organization before the change
    await saas.enforceSeats(organization, { fromRole, toRole: userRole })
    current.role = userRole

    const data = orgaUtility.countAdmin(organization, req.body.userId)
    if (data.adminCount === 0)
      throw new OrganizationForbidden("You cannot change the last admin role")

    const result = await model.organizations.update(organization)
    if (result.matchedCount === 0)
      throw new OrganizationError("Error while updating user in organization")

    const user = await model.users.getById(req.body.userId, true)
    await Mailing.organizationRightUpdate(user[0], req, organization.name)

    res.status(200).send({
      message: "Updated user from the organization",
    })
  } catch (err) {
    next(err)
  }
}

async function deleteUserFromOrganization(req, res, next) {
  try {
    requireParam(req.body.userId, OrganizationUnsupportedMediaType)

    let organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length === 0) throw new OrganizationNotFound()
    else organization = organization[0]

    let user = organization.users.filter(
      (oUser) => oUser.userId === req.body.userId,
    )

    if (user.length === 0)
      throw new OrganizationNotFound("User is not in " + organization.name)
    if (!ROLES.hasRevokeRoleAccess(user[0].role, req.userRole))
      throw new OrganizationForbidden() // Update role need to be lower or equal than my current role

    organization.users = organization.users.filter(
      (oUser) => oUser.userId !== req.body.userId,
    )

    const data = orgaUtility.countAdmin(organization, req.body.userId)
    if (data.adminCount === 0)
      throw new OrganizationForbidden("You cannot delete the last admin")

    const result = await model.organizations.update(organization)
    if (result.matchedCount === 0) throw new OrganizationError()

    user = await model.users.getById(req.body.userId, true)
    await Mailing.organizationDelete(user[0], req, organization.name)

    res.status(200).send({
      message: "User has been deleted from the organization",
    })
  } catch (err) {
    next(err)
  }
}

async function deleteConversationFromOrganization(req, res, next) {
  try {
    let organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length === 0) throw new OrganizationNotFound()
    else organization = organization[0]

    requireParam(req.body.conversationsId, OrganizationUnsupportedMediaType)
    const convIds = req.body.conversationsId.split(",")
    const userId = req.payload.data.userId

    let conversations = await model.conversations.listConvFromConvIds(
      convIds,
      req.params.organizationId,
      userId,
      req.userRole,
      RIGHTS.DELETE,
      req.query,
    )

    for (let conv of conversations.list) {
      await orgaUtility.trashConversation(conv)

      if (this?.app?.components?.IoHandler) {
        this.app.components.IoHandler.emit(
          "conversation_deleted",
          conv.organization.organizationId,
          conv._id,
          conv?.jobs?.transcription?.state,
        )
      }
    }

    if (conversations.count === convIds.length) {
      res.status(200).send({
        message: "Conversation has been deleted from the organization",
      })
    } else if (conversations.count === 0) {
      throw new ConversationError(
        `Error when deleting conversation : ${convIds}`,
      )
    } else {
      let message = "Conversation has been deleted from the organization :"
      conversations.list.map((c) => {
        message += " " + c._id
      })

      res.status(200).send({
        message,
      })
    }
  } catch (err) {
    next(err)
  }
}

// Restores the media of the trash the user is allowed to delete
async function restoreConversationFromOrganization(req, res, next) {
  try {
    requireParam(req.body.conversationsId, OrganizationUnsupportedMediaType)
    const convIds = req.body.conversationsId.split(",")

    const conversations = await model.conversations.listConvFromConvIds(
      convIds,
      req.params.organizationId,
      req.payload.data.userId,
      req.userRole,
      RIGHTS.DELETE,
      { size: convIds.length },
      true,
    )
    if (conversations.count === 0) throw new ConversationNotFound()

    const restored = conversations.list.map((conv) => conv._id.toString())
    throwIfError(await model.conversations.restoreFromTrash(restored))

    res.status(200).send({
      message: "Conversation has been restored",
      restored,
    })
  } catch (err) {
    next(err)
  }
}

async function updateConversationOwner(req, res, next) {
  try {
    const conversation = await model.conversations.getById(
      req.params.conversationId,
    )
    if (conversation.length !== 1) throw new ConversationNotFound()
    requireParam(req.body.userId, ConversationError, "User ID is required")
    const user = await model.users.getById(req.body.userId)
    if (user.length !== 1) throw new ConversationError("User not found")

    const organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length !== 1)
      throw new ConversationError("Organization not found")
    if (!organization[0].users.some((u) => u.userId === req.body.userId)) {
      throw new ConversationError("User is not part of the organization")
    }

    await model.conversations.update({
      _id: req.params.conversationId,
      owner: req.body.userId,
    })

    res.status(200).send({
      message: "Conversation owner updated",
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  addUserInOrganization,
  updateUserFromOrganization,
  deleteUserFromOrganization,
  deleteConversationFromOrganization,
  restoreConversationFromOrganization,
  updateConversationOwner,
}
