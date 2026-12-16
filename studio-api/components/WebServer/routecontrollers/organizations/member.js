const debug = require("debug")(
  "linto:components:WebServer:routecontrollers:organizations:member",
)
const model = require(`${process.cwd()}/lib/mongodb/models`)

const orgaUtility = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)
const { deleteFromTrash, deleteFromTrashByBatch } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/trash`,
)
const { denyBackofficeAccess } = require(
  `${process.cwd()}/components/WebServer/middlewares/access/organization`,
)

const RIGHT = require(`${process.cwd()}/lib/dao/conversation/rights`)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const TRASH = require(`${process.cwd()}/lib/dao/conversation/trash`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)

const {
  OrganizationError,
  OrganizationForbidden,
  OrganizationUnsupportedMediaType,
} = require(
  `${process.cwd()}/components/WebServer/error/exception/organization`,
)
const { ConversationError, ConversationNotFound } = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)
const { requireParam } = require(`${process.cwd()}/lib/utility/requireParam`)

async function leaveSelfFromOrganization(req, res, next) {
  try {
    denyBackofficeAccess(req)
    const userId = req.payload.data.userId

    let organization = await model.organizations.getByIdAndUser(
      req.params.organizationId,
      userId,
    )
    if (organization.length === 0)
      throw new OrganizationError("You are not part of this organization")

    const data = orgaUtility.countAdmin(organization[0], userId)
    if (data.adminCount === 1 && data.isAdmin)
      throw new OrganizationForbidden(
        "You cannot leave the organization because you are the last admin",
      )

    let new_users_list = organization[0].users.filter(
      (oUser) => oUser.userId !== userId,
    )
    let owner = organization[0].owner
    if (data.isAdmin && owner === userId) owner = data.otherAdmin[0]

    const result = await model.organizations.update({
      _id: req.params.organizationId,
      users: new_users_list,
      owner: owner,
    })

    if (result.matchedCount === 0) throw new OrganizationError()

    res.status(200).send({
      message: "You have left the organization",
    })
  } catch (err) {
    next(err)
  }
}

async function listForUser(req, right, trashed = false, query = req.query) {
  const filter = { ...query, paginate: false }

  const userId = req.payload.data.userId

  const organization = (
    await model.organizations.getByIdAndUser(
      req.params.organizationId,
      userId,
      { bypass: req.backofficeAccess },
    )
  )[0]
  if (!organization)
    throw new OrganizationError("You are not part of this organization")

  const userRole = ROLES.getUserRoleInOrg(organization, userId, {
    backofficeAccess: req.backofficeAccess,
  })

  if (filter.filter === "notags") {
    let categories = (
      await model.categories.getByScope(req.params.organizationId)
    ).map((category) => category._id.toString())
    let tags = (await model.tags.getTagByCategoryList(categories)).map((tag) =>
      tag._id.toString(),
    )
    filter.tags = tags
  }

  // Exclude conversations in private folders the user can't access
  if (userRole < ROLES.MAINTAINER) {
    const allFolders = await model.folders.getByOrganizationId(
      req.params.organizationId,
    )
    const restrictedFolderIds = allFolders
      .filter(
        (f) =>
          f.visibility === "private" &&
          f.owner !== userId &&
          !(f.members && f.members.some((m) => m.userId === userId)),
      )
      .map((f) => f._id.toString())
    if (restrictedFolderIds.length > 0) {
      filter.excludeFolderIds = restrictedFolderIds
    }
  }

  return await model.conversations.listConvFromOrga(
    req.params.organizationId,
    userId,
    userRole,
    right,
    filter,
    trashed,
  )
}

async function listConversationFromOrganization(req, res, next) {
  try {
    const conversations = await listForUser(req, RIGHT.READ)
    res.status(200).send(conversations)
  } catch (err) {
    next(err)
  }
}

// The trash holds the media the user is allowed to delete
async function listTrashFromOrganization(req, res, next) {
  try {
    const conversations = await listForUser(req, RIGHT.DELETE, true)
    for (const conversation of conversations.list) {
      conversation.trashExpiresAt = TRASH.expirationDate(conversation)
    }
    res.status(200).send(conversations)
  } catch (err) {
    next(err)
  }
}

// Among the media asked, those of the trash the user is allowed to delete
async function listTrashedSelection(req) {
  requireParam(req.body.conversationsId, OrganizationUnsupportedMediaType)
  const convIds = req.body.conversationsId.split(",")

  const conversations = throwIfError(
    await model.conversations.listConvFromConvIds(
      convIds,
      req.params.organizationId,
      req.payload.data.userId,
      req.userRole,
      RIGHT.DELETE,
      { size: convIds.length },
      true,
    ),
  )
  if (conversations.count === 0) throw new ConversationNotFound()
  return conversations.list
}

async function restoreConversationFromOrganization(req, res, next) {
  try {
    const conversations = await listTrashedSelection(req)

    const restored = conversations.map((conv) => conv._id.toString())
    throwIfError(await model.conversations.restoreFromTrash(restored))

    res.status(200).send({
      message: "Conversation has been restored",
      restored,
    })
  } catch (err) {
    next(err)
  }
}

// Without waiting for their days in the trash to be over
async function deleteTrashedConversationFromOrganization(req, res, next) {
  try {
    const conversations = await listTrashedSelection(req)

    const deleted = await deleteFromTrash(req, conversations)
    if (deleted.length === 0) {
      throw new ConversationError("Error when deleting conversation")
    }

    res.status(200).send({
      message: "Conversation has been deleted for good",
      deleted,
    })
  } catch (err) {
    next(err)
  }
}

// Deletes for good every media of the trash the user is allowed to delete
async function emptyTrashFromOrganization(req, res, next) {
  try {
    // The whole trash, whatever the request filters on
    async function listTrash(size) {
      const trashed = throwIfError(
        await listForUser(req, RIGHT.DELETE, true, { size }),
      )
      return trashed.list
    }

    const { deleted, failed } = await deleteFromTrashByBatch(req, listTrash)

    res.status(200).send({
      message: "The trash has been emptied",
      deleted,
      failed,
    })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  listConversationFromOrganization,
  listTrashFromOrganization,
  restoreConversationFromOrganization,
  deleteTrashedConversationFromOrganization,
  emptyTrashFromOrganization,
  leaveSelfFromOrganization,
}
