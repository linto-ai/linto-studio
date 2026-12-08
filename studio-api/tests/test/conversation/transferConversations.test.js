jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: { getConvsListByIds: jest.fn(), update: jest.fn() },
  organizations: { getById: jest.fn(), getByIds: jest.fn() },
  folders: { getById: jest.fn() },
}))

jest.mock(
  `${process.cwd()}/components/WebServer/middlewares/access/platform`,
  () => ({
    isReadOnlyScope: () => false,
    isSystemAdministrator: async () => false,
  }),
)

const model = require(`${process.cwd()}/lib/mongodb/models`)
const { transferConversations } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/conversation/transfer`,
)
const { asMaintainerOrConversationOwnerAccess } = require(
  `${process.cwd()}/components/WebServer/middlewares/access/organization`,
)

const CONV_ID = "a".repeat(24)
const SOURCE_ID = "b".repeat(24)
const TARGET_ID = "c".repeat(24)
const FOLDER_ID = "d".repeat(24)

function conversation(overrides = {}) {
  return {
    _id: CONV_ID,
    owner: "owner",
    sharedWithUsers: [
      { userId: "target-member", right: 3 },
      { userId: "outsider", right: 1 },
    ],
    organization: {
      organizationId: SOURCE_ID,
      membersRight: 1,
      customRights: [{ userId: "source-member", right: 7 }],
    },
    type: { child_conversations: [] },
    ...overrides,
  }
}

const source = {
  _id: SOURCE_ID,
  users: [
    { userId: "owner", role: 2 },
    { userId: "source-member", role: 1 },
    { userId: "maintainer", role: 5 },
  ],
}
const target = {
  _id: TARGET_ID,
  users: [
    { userId: "owner", role: 2 },
    { userId: "target-member", role: 1 },
    { userId: "target-admin", role: 6 },
  ],
}

async function transfer(body, userId = "owner") {
  const req = {
    payload: { data: { userId } },
    params: { organizationId: SOURCE_ID },
    body: { conversationIds: [CONV_ID], ...body },
  }
  const res = { status: jest.fn(() => res), send: jest.fn() }
  const next = jest.fn()
  const emit = jest.fn()
  await transferConversations.call(
    { app: { components: { IoHandler: { emit } } } },
    req,
    res,
    next,
  )
  return { res, next, emit }
}

function refusalName(next) {
  return next.mock.calls[0]?.[0]?.name
}

beforeEach(() => {
  jest.clearAllMocks()
  model.conversations.getConvsListByIds.mockResolvedValue([conversation()])
  model.conversations.update.mockResolvedValue({ matchedCount: 1 })
  model.organizations.getByIds.mockResolvedValue([source])
  model.organizations.getById.mockResolvedValue([target])
  model.folders.getById.mockResolvedValue([])
})

describe("transferConversations, owner change", () => {
  test("sets the new owner and drops its custom right", async () => {
    const { res } = await transfer({ ownerId: "source-member" })
    expect(res.status).toHaveBeenCalledWith(200)
    expect(model.conversations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "source-member",
        organization: {
          organizationId: SOURCE_ID,
          membersRight: 1,
          customRights: [],
        },
      }),
    )
    const payload = model.conversations.update.mock.calls[0][0]
    expect(payload).not.toHaveProperty("tags")
    expect(payload).not.toHaveProperty("folderId")
  })

  test("rejects an owner outside the organization", async () => {
    const { next } = await transfer({ ownerId: "outsider" })
    expect(next).toHaveBeenCalledWith(expect.any(Error))
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("rejects a move to the organization of the conversation", async () => {
    model.organizations.getById.mockResolvedValue([source])
    const { next } = await transfer({ organizationId: SOURCE_ID })
    expect(next).toHaveBeenCalledWith(expect.any(Error))
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("requires an owner or an organization", async () => {
    const { next } = await transfer({})
    expect(next).toHaveBeenCalledWith(expect.any(Error))
  })

  test("propagates to the child conversations", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation({ type: { child_conversations: ["child"] } }),
    ])
    await transfer({ ownerId: "source-member" })
    expect(model.conversations.update).toHaveBeenCalledTimes(2)
  })
})

describe("transferConversations, move to an organization", () => {
  test("moves with the caller as default owner", async () => {
    const { res, emit } = await transfer({ organizationId: TARGET_ID })
    expect(res.status).toHaveBeenCalledWith(200)
    expect(model.conversations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "owner",
        tags: [],
        folderId: null,
        sharedWithUsers: [
          { userId: "outsider", right: 1 },
          { userId: "source-member", right: 7, sharedBy: "owner" },
        ],
        organization: {
          organizationId: TARGET_ID,
          membersRight: 1,
          customRights: [{ userId: "target-member", right: 3 }],
        },
      }),
    )
    expect(emit).toHaveBeenCalledWith(
      "conversation_deleted",
      SOURCE_ID,
      CONV_ID,
      undefined,
    )
    expect(emit).toHaveBeenCalledWith("folders_refresh", TARGET_ID)
  })

  test("keeps the custom right of a member of both organizations", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation({
        sharedWithUsers: [],
        organization: {
          organizationId: SOURCE_ID,
          membersRight: 1,
          customRights: [{ userId: "target-admin", right: 7 }],
        },
      }),
    ])
    await transfer({ organizationId: TARGET_ID })
    expect(model.conversations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        sharedWithUsers: [],
        organization: {
          organizationId: TARGET_ID,
          membersRight: 1,
          customRights: [{ userId: "target-admin", right: 7 }],
        },
      }),
    )
  })

  test("applies the chosen owner and members right", async () => {
    await transfer({
      organizationId: TARGET_ID,
      ownerId: "target-member",
      membersRight: 0,
    })
    expect(model.conversations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: "target-member",
        organization: {
          organizationId: TARGET_ID,
          membersRight: 0,
          customRights: [],
        },
      }),
    )
  })

  test("a private folder imposes its rights", async () => {
    model.folders.getById.mockResolvedValue([
      {
        _id: FOLDER_ID,
        organizationId: TARGET_ID,
        visibility: "private",
        owner: "owner",
        members: [{ userId: "target-admin", right: 31 }],
      },
    ])
    await transfer({ organizationId: TARGET_ID, folderId: FOLDER_ID })
    expect(model.conversations.update).toHaveBeenCalledWith(
      expect.objectContaining({
        folderId: FOLDER_ID,
        organization: {
          organizationId: TARGET_ID,
          membersRight: 0,
          customRights: [{ userId: "target-admin", right: 31 }],
        },
      }),
    )
  })

  test("rejects a folder of another organization", async () => {
    model.folders.getById.mockResolvedValue([
      { _id: FOLDER_ID, organizationId: SOURCE_ID },
    ])
    const { next } = await transfer({
      organizationId: TARGET_ID,
      folderId: FOLDER_ID,
    })
    expect(refusalName(next)).toBe("FolderNotFound")
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("rejects a private folder the caller cannot see", async () => {
    model.folders.getById.mockResolvedValue([
      {
        _id: FOLDER_ID,
        organizationId: TARGET_ID,
        visibility: "private",
        owner: "target-admin",
        members: [],
      },
    ])
    const { next } = await transfer({
      organizationId: TARGET_ID,
      folderId: FOLDER_ID,
    })
    expect(refusalName(next)).toBe("FolderNotFound")
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("rejects a caller who cannot upload in the target", async () => {
    model.organizations.getById.mockResolvedValue([
      { ...target, users: [{ userId: "owner", role: 1 }] },
    ])
    const { next } = await transfer({ organizationId: TARGET_ID })
    expect(refusalName(next)).toBe("OrganizationForbidden")
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("rejects a maintainer who is not in the target", async () => {
    const { next } = await transfer({ organizationId: TARGET_ID }, "maintainer")
    expect(refusalName(next)).toBe("OrganizationForbidden")
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("rejects an owner outside the target organization", async () => {
    const { next } = await transfer({
      organizationId: TARGET_ID,
      ownerId: "source-member",
    })
    expect(next).toHaveBeenCalledWith(expect.any(Error))
  })
})

describe("transferConversations, conversations of the route", () => {
  test("refuses a conversation of another organization", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation({ organization: { organizationId: TARGET_ID } }),
    ])
    const { next } = await transfer({ ownerId: "source-member" }, "maintainer")
    expect(refusalName(next)).toBe("ConversationNotShared")
    expect(model.conversations.update).not.toHaveBeenCalled()
  })

  test("refuses unknown conversations and a missing list", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([])
    const unknown = await transfer({ ownerId: "source-member" })
    expect(refusalName(unknown.next)).toBe("ConversationNotShared")
    const missing = await transfer({
      conversationIds: "x",
      ownerId: "source-member",
    })
    expect(refusalName(missing.next)).toBe("ConversationIdRequire")
  })
})

describe("asMaintainerOrConversationOwnerAccess", () => {
  async function check(userId, conversationIds = [CONV_ID]) {
    const next = jest.fn()
    await asMaintainerOrConversationOwnerAccess(
      {
        payload: { data: { userId } },
        params: { organizationId: SOURCE_ID },
        body: { conversationIds },
      },
      {},
      next,
    )
    return next
  }

  beforeEach(() => {
    model.organizations.getById.mockResolvedValue([source])
  })

  test("grants the maintainers and the owner of the conversations", async () => {
    expect(await check("maintainer")).toHaveBeenCalledWith()
    expect(await check("owner")).toHaveBeenCalledWith()
  })

  test("refuses the other users, even with every right", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation({
        sharedWithUsers: [{ userId: "outsider", right: 31 }],
        organization: {
          organizationId: SOURCE_ID,
          membersRight: 31,
          customRights: [{ userId: "source-member", right: 31 }],
        },
      }),
    ])
    expect(refusalName(await check("source-member"))).toBe(
      "OrganizationForbidden",
    )
    expect(refusalName(await check("outsider"))).toBe("OrganizationForbidden")
  })

  test("refuses an owner of only a part of the list", async () => {
    const other = "e".repeat(24)
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation(),
      conversation({ _id: other, owner: "maintainer" }),
    ])
    expect(refusalName(await check("owner", [CONV_ID, other]))).toBe(
      "OrganizationForbidden",
    )
  })

  test("refuses an owner of a conversation of another organization", async () => {
    model.conversations.getConvsListByIds.mockResolvedValue([
      conversation({ organization: { organizationId: TARGET_ID } }),
    ])
    expect(refusalName(await check("owner"))).toBe("OrganizationForbidden")
  })
})
