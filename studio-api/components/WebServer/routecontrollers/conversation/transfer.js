const model = require(`${process.cwd()}/lib/mongodb/models`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)
const { loadBatch } = require(
  `${process.cwd()}/components/WebServer/middlewares/access/conversation`,
)

const {
  ConversationMetadataRequire,
  ConversationError,
  ConversationIdRequire,
  ConversationNotShared,
} = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)
const { OrganizationNotFound, OrganizationForbidden } = require(
  `${process.cwd()}/components/WebServer/error/exception/organization`,
)

const OBJECT_ID = /^[0-9a-fA-F]{24}$/
const CONVERSATION_PROJECTION = {
  owner: 1,
  sharedWithUsers: 1,
  organization: 1,
  type: 1,
  "jobs.transcription.state": 1,
}

function isMember(organization, userId) {
  return organization.users.some((user) => user.userId === userId)
}

function withoutUser(rights, userId) {
  return (rights ?? []).filter((right) => right.userId !== userId)
}

function parseMembersRight(value) {
  if (value === undefined || value === null) return undefined
  const membersRight = parseInt(value, 10)
  if (Number.isNaN(membersRight) || !RIGHTS.validRight(membersRight))
    throw new ConversationMetadataRequire("A valid membersRight is required")
  return membersRight
}

async function getTargetOrganization(organizationId, userId) {
  if (typeof organizationId !== "string" || !OBJECT_ID.test(organizationId))
    throw new OrganizationNotFound()
  const organizations = throwIfError(
    await model.organizations.getById(organizationId),
  )
  if (organizations.length !== 1) throw new OrganizationNotFound()
  // Not paid yet: hidden, as in the organization access
  if (organizations[0].pendingCheckout) throw new OrganizationNotFound()

  // Same floor as an upload into the organization
  const role = ROLES.getUserRoleInOrg(organizations[0], userId)
  if (!ROLES.hasRoleAccess(role, ROLES.UPLOADER))
    throw new OrganizationForbidden()
  return { organization: organizations[0], role }
}

async function getTargetFolder(folderId, organizationId, userId, role) {
  if (folderId === undefined || folderId === null) return null
  if (typeof folderId !== "string" || !OBJECT_ID.test(folderId))
    throw new ConversationMetadataRequire("Folder not found")
  const folders = await model.folders.getById(folderId)
  if (folders.length === 0 || folders[0].organizationId !== organizationId)
    throw new ConversationMetadataRequire("Folder not found")

  const folder = folders[0]
  const visible =
    folder.visibility !== "private" ||
    folder.owner === userId ||
    (folder.members ?? []).some((member) => member.userId === userId)
  if (!visible && !ROLES.hasRoleAccess(role, ROLES.MAINTAINER))
    throw new ConversationMetadataRequire("Folder not found")
  return folder
}

// Rights of the new owner come from the ownership, not from an entry
function ownedBy(ownerId, sharedWithUsers, organization) {
  return {
    owner: ownerId,
    sharedWithUsers: withoutUser(sharedWithUsers, ownerId),
    organization: {
      ...organization,
      customRights: withoutUser(organization.customRights, ownerId),
    },
  }
}

// New owner inside the organization of each conversation
function ownerChanges(batch, ownerId) {
  return batch.map(({ conv, organization }) => {
    if (!organization) throw new OrganizationNotFound()
    if (!isMember(organization, ownerId))
      throw new ConversationError("User is not part of the organization")
    return {
      conversation: conv,
      payload: ownedBy(ownerId, conv.sharedWithUsers, conv.organization),
    }
  })
}

// Individual rights follow the conversation: custom rights for the members
// of the target, shares for the others. A private folder imposes its members
function movedRights(conversation, target, folder, membersRight, userId) {
  const memberIds = new Set(target.users.map((user) => user.userId))
  const shares = conversation.sharedWithUsers ?? []
  const sharedUserIds = new Set(shares.map((share) => share.userId))
  const formerRights = (conversation.organization.customRights ?? []).filter(
    (customRight) => !sharedUserIds.has(customRight.userId),
  )

  const sharedWithUsers = []
  let customRights = []
  for (const share of shares) {
    if (memberIds.has(share.userId)) {
      customRights.push(share)
    } else {
      sharedWithUsers.push(share)
    }
  }
  for (const formerRight of formerRights) {
    if (memberIds.has(formerRight.userId)) {
      customRights.push(formerRight)
    } else {
      sharedWithUsers.push({ ...formerRight, sharedBy: userId })
    }
  }

  let right = membersRight
  if (right === undefined) right = conversation.organization.membersRight
  if (folder?.visibility === "private") {
    right = RIGHTS.UNDEFINED
    customRights = folder.members ?? []
  }
  return {
    sharedWithUsers,
    organization: {
      organizationId: target._id.toString(),
      membersRight: right,
      customRights,
    },
  }
}

async function organizationChanges(batch, body, userId) {
  const { organization: target, role } = await getTargetOrganization(
    body.organizationId,
    userId,
  )
  const organizationId = target._id.toString()
  const ownerId = body.ownerId || userId
  if (!isMember(target, ownerId))
    throw new ConversationError("User is not part of the organization")

  const folder = await getTargetFolder(
    body.folderId,
    organizationId,
    userId,
    role,
  )
  const membersRight = parseMembersRight(body.membersRight)

  return batch.map(({ conv }) => {
    if (conv.organization.organizationId === organizationId)
      throw new ConversationError("Conversation already in the organization")
    const rights = movedRights(conv, target, folder, membersRight, userId)
    const payload = ownedBy(
      ownerId,
      rights.sharedWithUsers,
      rights.organization,
    )
    // Tags belong to the organization left behind
    payload.tags = []
    payload.folderId = null
    if (folder) payload.folderId = folder._id.toString()
    return { conversation: conv, payload }
  })
}

async function applyChange({ conversation, payload }) {
  const result = throwIfError(
    await model.conversations.update({ _id: conversation._id, ...payload }),
  )
  if (result.matchedCount === 0) throw new ConversationError()

  for (const childId of conversation.type?.child_conversations ?? []) {
    throwIfError(
      await model.conversations.update({
        _id: childId,
        owner: payload.owner,
        sharedWithUsers: payload.sharedWithUsers,
        organization: payload.organization,
      }),
    )
  }
}

function notifyMoves(ioHandler, changes) {
  if (!ioHandler) return
  const organizationIds = new Set()
  for (const { conversation, payload } of changes) {
    const fromOrganizationId = conversation.organization.organizationId
    ioHandler.emit(
      "conversation_deleted",
      fromOrganizationId,
      conversation._id,
      conversation.jobs?.transcription?.state,
    )
    organizationIds.add(fromOrganizationId)
    organizationIds.add(payload.organization.organizationId)
  }
  for (const organizationId of organizationIds) {
    ioHandler.emit("folders_refresh", organizationId)
  }
}

async function transferConversations(req, res, next) {
  try {
    const userId = req.payload.data.userId
    const { conversationIds, ownerId, organizationId } = req.body
    if (!Array.isArray(conversationIds) || conversationIds.length === 0)
      throw new ConversationIdRequire()
    if (!ownerId && !organizationId)
      throw new ConversationMetadataRequire(
        "ownerId or organizationId is required",
      )
    if (ownerId !== undefined && typeof ownerId !== "string")
      throw new ConversationMetadataRequire("ownerId must be a string")

    const batch = await loadBatch(
      [...new Set(conversationIds)],
      CONVERSATION_PROJECTION,
    )
    // A maintainer is granted on the organization, not on the conversations
    for (const { conv } of batch) {
      if (conv?.organization.organizationId !== req.params.organizationId)
        throw new ConversationNotShared()
    }

    let changes
    if (organizationId) {
      changes = await organizationChanges(batch, req.body, userId)
    } else {
      changes = ownerChanges(batch, ownerId)
    }

    for (const change of changes) await applyChange(change)
    if (organizationId) notifyMoves(this?.app?.components?.IoHandler, changes)

    res.status(200).send({
      message: "Conversations transferred",
      conversationIds: changes.map(({ conversation }) =>
        conversation._id.toString(),
      ),
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { transferConversations }
