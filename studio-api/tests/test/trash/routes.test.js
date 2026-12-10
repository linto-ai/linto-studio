// Deleting a media moves it to the trash of its organization, where the user
// who could delete it can list it, restore it or delete it for good.

jest.mock("debug", () => () => () => {})

const moment = require("moment")

jest.mock(`${process.cwd()}/lib/logger/logger`, () => ({ error: jest.fn() }))
jest.mock(`${process.cwd()}/lib/logger/manager`, () => ({
  logRetentionEvent: jest.fn(),
}))
jest.mock(`${process.cwd()}/lib/saas`, () => ({}))
jest.mock(`${process.cwd()}/lib/mailer/mailing`, () => ({}))
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/user/defaultOrganization`,
  () => ({}),
)
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/user/personalOrganization`,
  () => ({}),
)
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/user/invitation`,
  () => ({}),
)
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/speakerIdentification/triggers`,
  () => ({}),
)
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/files/store`,
  () => ({
    deleteAudioFileIfOrphaned: jest.fn(),
    cascadeDeleteSampleFiles: jest.fn(),
  }),
)
jest.mock(
  `${process.cwd()}/components/WebServer/middlewares/access/organization`,
  () => ({ denyBackofficeAccess: jest.fn() }),
)
for (const dep of [
  "controllers/conversation/utility",
  "controllers/user/utility",
  "controllers/job/fetchHandler",
  "middlewares/access/conversation",
]) {
  jest.mock(`${process.cwd()}/components/WebServer/${dep}`, () => ({}))
}
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: {
    getById: jest.fn(),
    delete: jest.fn(),
    moveToTrash: jest.fn(),
    restoreFromTrash: jest.fn(),
    listConvFromConvIds: jest.fn(),
    listConvFromOrga: jest.fn(),
  },
  conversationSubtitles: { deleteAllFromConv: jest.fn() },
  categories: { getByScope: jest.fn() },
  organizations: { getById: jest.fn(), getByIdAndUser: jest.fn() },
  folders: { getByOrganizationId: jest.fn() },
}))

const LogManager = require(`${process.cwd()}/lib/logger/manager`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const { trashConversation } = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)
const { deleteConversation } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/conversation/conversation`,
)
const { deleteConversationFromOrganization } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/maintainer`,
)
const {
  listTrashFromOrganization,
  restoreConversationFromOrganization,
  deleteTrashedConversationFromOrganization,
  emptyTrashFromOrganization,
} = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/member`,
)

const ORG = "org-1"

function media(id, overrides = {}) {
  return {
    _id: id,
    organization: { organizationId: ORG },
    type: { mode: "canonical", child_conversations: [] },
    ...overrides,
  }
}

// What a listing of the model answers
function listed(...medias) {
  return { count: medias.length, list: medias }
}

async function call(controller, req) {
  const res = { status: jest.fn(() => res), send: jest.fn() }
  const next = jest.fn()
  await controller(
    {
      params: { organizationId: ORG },
      query: {},
      body: {},
      payload: { data: { userId: "user-1" } },
      userRole: ROLES.MEMBER,
      ...req,
    },
    res,
    next,
  )
  return { res, next }
}

beforeEach(() => {
  jest.clearAllMocks()
  delete process.env.MEDIA_TRASH_RETENTION_DAYS
  model.conversations.moveToTrash.mockResolvedValue({ matchedCount: 1 })
  model.conversations.restoreFromTrash.mockResolvedValue({ matchedCount: 1 })
  model.conversations.delete.mockResolvedValue({ deletedCount: 1 })
  model.conversationSubtitles.deleteAllFromConv.mockResolvedValue({})
  model.categories.getByScope.mockResolvedValue([])
  model.organizations.getById.mockResolvedValue([{ _id: ORG, users: [] }])
  model.organizations.getByIdAndUser.mockResolvedValue([
    { _id: ORG, users: [{ userId: "user-1", role: ROLES.MEMBER }] },
  ])
  model.folders.getByOrganizationId.mockResolvedValue([])
})

describe("trashConversation", () => {
  test("moves a media to the trash and keeps its record", async () => {
    await trashConversation(media("a"))

    expect(model.conversations.moveToTrash).toHaveBeenCalledWith("a")
    expect(model.conversations.delete).not.toHaveBeenCalled()
  })

  test.each([
    ["a child", { type: { mode: "child", child_conversations: [] } }],
    [
      "a translation",
      { type: { mode: "translation", child_conversations: [] } },
    ],
    ["a one-shot media", { deleteOnFetch: true }],
  ])(
    "deletes %s for good, the trash never lists it",
    async (_case, overrides) => {
      await trashConversation(media("a", overrides))

      expect(model.conversations.delete).toHaveBeenCalledWith("a")
      expect(model.conversations.moveToTrash).not.toHaveBeenCalled()
    },
  )

  test("fails when the media could not be moved", async () => {
    model.conversations.moveToTrash.mockResolvedValue(
      new Error("database down"),
    )

    await expect(trashConversation(media("a"))).rejects.toThrow("database down")
  })
})

describe("deleting", () => {
  test("a conversation by its id moves it to the trash", async () => {
    model.conversations.getById.mockResolvedValue([media("a")])

    const { res } = await call(deleteConversation, {
      params: { conversationId: "a" },
    })

    expect(model.conversations.moveToTrash).toHaveBeenCalledWith("a")
    expect(model.conversations.delete).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(200)
  })

  test("a selection moves each media to the trash", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(
      listed(media("a"), media("b")),
    )

    const { res } = await call(deleteConversationFromOrganization, {
      body: { conversationsId: "a,b" },
    })

    expect(model.conversations.moveToTrash).toHaveBeenCalledWith("a")
    expect(model.conversations.moveToTrash).toHaveBeenCalledWith("b")
    expect(model.conversations.delete).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(200)
  })
})

describe("restoring", () => {
  test("brings back the media of the trash the user may delete", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(
      listed(media("a"), media("b")),
    )

    const { res } = await call(restoreConversationFromOrganization, {
      body: { conversationsId: "a,b,c" },
    })

    expect(model.conversations.listConvFromConvIds).toHaveBeenCalledWith(
      ["a", "b", "c"],
      ORG,
      "user-1",
      ROLES.MEMBER,
      RIGHTS.DELETE,
      { size: 3 },
      true,
    )
    expect(model.conversations.restoreFromTrash).toHaveBeenCalledWith([
      "a",
      "b",
    ])
    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ restored: ["a", "b"] }),
    )
  })

  test("answers not found when none can be restored", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(listed())

    const { res, next } = await call(restoreConversationFromOrganization, {
      body: { conversationsId: "a" },
    })

    expect(next.mock.calls[0][0].name).toBe("ConversationNotFound")
    expect(res.send).not.toHaveBeenCalled()
  })

  test("needs the ids of the media", async () => {
    const { next } = await call(restoreConversationFromOrganization, {})

    expect(next).toHaveBeenCalledTimes(1)
    expect(model.conversations.listConvFromConvIds).not.toHaveBeenCalled()
  })
})

describe("deleting for good from the trash", () => {
  test("deletes the media of the trash the user may delete and logs each", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(
      listed(media("a"), media("b")),
    )

    const { res } = await call(deleteTrashedConversationFromOrganization, {
      body: { conversationsId: "a,b,c" },
    })

    expect(model.conversations.delete).toHaveBeenCalledWith("a")
    expect(model.conversations.delete).toHaveBeenCalledWith("b")
    expect(LogManager.logRetentionEvent).toHaveBeenCalledTimes(2)
    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: ["a", "b"] }),
    )
  })

  test("leaves out a media that could not be deleted", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(
      listed(media("a"), media("b")),
    )
    model.conversations.delete.mockResolvedValueOnce({ deletedCount: 0 })

    const { res } = await call(deleteTrashedConversationFromOrganization, {
      body: { conversationsId: "a,b" },
    })

    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: ["b"] }),
    )
  })

  test("fails when none could be deleted", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(
      listed(media("a")),
    )
    model.conversations.delete.mockResolvedValue({ deletedCount: 0 })

    const { res, next } = await call(
      deleteTrashedConversationFromOrganization,
      { body: { conversationsId: "a" } },
    )

    expect(next.mock.calls[0][0].name).toBe("ConversationError")
    expect(res.send).not.toHaveBeenCalled()
  })

  test("answers not found when none is in the trash", async () => {
    model.conversations.listConvFromConvIds.mockResolvedValue(listed())

    const { next } = await call(deleteTrashedConversationFromOrganization, {
      body: { conversationsId: "a" },
    })

    expect(next.mock.calls[0][0].name).toBe("ConversationNotFound")
    expect(model.conversations.delete).not.toHaveBeenCalled()
  })
})

describe("emptying the trash", () => {
  test("deletes for good what the user may delete, whatever the request filters on", async () => {
    model.conversations.listConvFromOrga.mockResolvedValue(
      listed(media("a"), media("b")),
    )

    const { res } = await call(emptyTrashFromOrganization, {
      query: { name: "meeting", size: "1" },
    })

    expect(model.conversations.listConvFromOrga).toHaveBeenCalledWith(
      ORG,
      "user-1",
      ROLES.MEMBER,
      RIGHTS.DELETE,
      { size: 100, paginate: false },
      true,
    )
    expect(model.conversations.delete).toHaveBeenCalledWith("a")
    expect(model.conversations.delete).toHaveBeenCalledWith("b")
    expect(LogManager.logRetentionEvent).toHaveBeenCalledTimes(2)
    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 2, failed: 0 }),
    )
  })

  test("an empty trash is not an error", async () => {
    model.conversations.listConvFromOrga.mockResolvedValue(listed())

    const { res } = await call(emptyTrashFromOrganization, {})

    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ deleted: 0, failed: 0 }),
    )
  })
})

describe("listing the trash", () => {
  const trashedOn = "2030-01-10T10:00:00+00:00"

  beforeEach(() => {
    model.conversations.listConvFromOrga.mockResolvedValue(
      listed(media("a", { expiresAt: trashedOn })),
    )
  })

  test("asks for what the user may delete and tells when each is deleted for good", async () => {
    process.env.MEDIA_TRASH_RETENTION_DAYS = "7"

    const { res } = await call(listTrashFromOrganization, {})

    expect(model.conversations.listConvFromOrga).toHaveBeenCalledWith(
      ORG,
      "user-1",
      ROLES.MEMBER,
      RIGHTS.DELETE,
      expect.any(Object),
      true,
    )
    const [answer] = res.send.mock.calls[0]
    expect(answer.count).toBe(1)
    expect(answer.list[0].trashExpiresAt).toBe(
      moment(trashedOn).add(7, "day").format(),
    )
  })

  test("leaves out the private folders the user cannot open", async () => {
    model.folders.getByOrganizationId.mockResolvedValue([
      { _id: "folder-1", visibility: "private", owner: "other" },
    ])

    await call(listTrashFromOrganization, {})

    const filter = model.conversations.listConvFromOrga.mock.calls[0][4]
    expect(filter.excludeFolderIds).toEqual(["folder-1"])
  })
})
