// A media in the trash answers as a deleted one on every route reaching it
// by its id, and so do its children.

jest.mock("debug", () => () => () => {})

const moment = require("moment")

jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: { getById: jest.fn(), getConvsListByIds: jest.fn() },
  organizations: { getById: jest.fn(), getByIds: jest.fn() },
}))
jest.mock(
  `${process.cwd()}/components/WebServer/middlewares/access/platform`,
  () => ({
    isReadOnlyScope: () => false,
    isSystemAdministrator: async () => false,
  }),
)

const model = require(`${process.cwd()}/lib/mongodb/models`)
const { ConversationNotShared, ConversationReadAccessDenied } = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)
const {
  asReadAccess,
  asDeleteAccess,
  asReadBatchAccess,
  asShareBatchAccess,
  hasAccess,
} = require(
  `${process.cwd()}/components/WebServer/middlewares/access/conversation`,
)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)

const MEDIA = "aaaaaaaaaaaaaaaaaaaaaaa1"
const CHILD = "aaaaaaaaaaaaaaaaaaaaaaa2"
const ORG = "bbbbbbbbbbbbbbbbbbbbbbb1"

const over = () => moment().subtract(1, "day").format()
const toCome = () => moment().add(1, "day").format()

function media(overrides = {}) {
  return {
    _id: MEDIA,
    owner: "me",
    sharedWithUsers: [],
    organization: { organizationId: ORG, customRights: [], membersRight: 0 },
    type: { mode: "canonical", child_conversations: [CHILD] },
    ...overrides,
  }
}

function child() {
  return media({
    _id: CHILD,
    type: { mode: "child", from_parent_id: MEDIA, child_conversations: [] },
  })
}

function store(...conversations) {
  const byId = new Map(conversations.map((conv) => [conv._id, conv]))
  model.conversations.getById.mockImplementation(async (id) =>
    byId.has(id) ? [byId.get(id)] : [],
  )
  model.conversations.getConvsListByIds.mockImplementation(async (ids) =>
    ids.filter((id) => byId.has(id)).map((id) => byId.get(id)),
  )
}

async function call(middleware, conversationId, method = "GET") {
  const next = jest.fn()
  const req = {
    method,
    params: { conversationId },
    body: { conversations: conversationId },
    payload: { data: { userId: "me" } },
  }
  await middleware(req, {}, next)
  return next.mock.calls[0][0]
}

beforeEach(() => {
  jest.clearAllMocks()
  const organization = { _id: ORG, users: [{ userId: "me", role: 6 }] }
  model.organizations.getById.mockResolvedValue([organization])
  model.organizations.getByIds.mockResolvedValue([organization])
})

describe("a media in the trash", () => {
  beforeEach(() => store(media({ expiresAt: over() }), child()))

  test("is not read anymore, even by its owner", async () => {
    expect(await call(asReadAccess, MEDIA)).toBeInstanceOf(
      ConversationNotShared,
    )
  })

  test("is not deleted a second time", async () => {
    expect(await call(asDeleteAccess, MEDIA, "DELETE")).toBeInstanceOf(
      ConversationNotShared,
    )
  })

  test("is not opened by the editor", async () => {
    expect(await hasAccess(MEDIA, "me", RIGHTS.READ)).toBe(false)
  })

  test("takes its children along", async () => {
    expect(await call(asReadAccess, CHILD)).toBeInstanceOf(
      ConversationNotShared,
    )
  })

  test("is refused in a batch", async () => {
    expect(await call(asReadBatchAccess, MEDIA, "POST")).toBeInstanceOf(
      ConversationReadAccessDenied,
    )
    expect(await call(asShareBatchAccess, MEDIA, "POST")).toBeInstanceOf(
      ConversationNotShared,
    )
  })
})

describe("a media out of the trash", () => {
  test.each([
    ["without a date", () => media()],
    ["with a removed date", () => media({ expiresAt: null })],
    ["with a date to come", () => media({ expiresAt: toCome() })],
  ])("is reached %s, and so is its child", async (_case, build) => {
    store(build(), child())

    expect(await call(asReadAccess, MEDIA)).toBeUndefined()
    expect(await call(asReadAccess, CHILD)).toBeUndefined()
    expect(await call(asReadBatchAccess, MEDIA, "POST")).toBeUndefined()
  })

  test("a child whose parent is gone keeps its own access rule", async () => {
    store(child())

    expect(await call(asReadAccess, CHILD)).toBeUndefined()
  })
})
