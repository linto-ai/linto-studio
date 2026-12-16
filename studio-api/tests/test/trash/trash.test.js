// A media is in the trash from its expiresAt on, whether a user deleted it or
// its retention ended. It leaves the listings, and is deleted for good once
// its days in the trash are over.

jest.mock("debug", () => () => () => {})

const moment = require("moment")

const mockAggregate = jest.fn(() => ({ toArray: async () => [] }))

jest.mock(`${process.cwd()}/lib/mongodb/driver`, () => ({
  constructor: {
    db: { collection: () => ({ aggregate: mockAggregate }) },
    mongoDb: { ObjectId: require("bson").ObjectId },
  },
}))

jest.mock(
  `${process.cwd()}/lib/mongodb/models/organization/organizations`,
  () => ({
    getMediaRetention: jest.fn(),
  }),
)

const organizations = require(
  `${process.cwd()}/lib/mongodb/models/organization/organizations`,
)
const conversations = require(
  `${process.cwd()}/lib/mongodb/models/conversation/conversations`,
)
const folders = require(
  `${process.cwd()}/lib/mongodb/models/organization/folders`,
)
const tags = require(`${process.cwd()}/lib/mongodb/models/taxonomy/tags`)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const TRASH = require(`${process.cwd()}/lib/dao/conversation/trash`)

const CONV = "507f1f77bcf86cd799439011"
const ORG = "507f1f77bcf86cd799439012"
const CATEGORY = "507f1f77bcf86cd799439013"

let find
let paginate
let update
let now
let outOfTrash
let inTrash

beforeAll(() => {
  jest.useFakeTimers().setSystemTime(new Date("2030-01-15T10:00:00Z"))
  now = moment().format()
  outOfTrash = { $not: { $lte: now } }
  inTrash = { $lte: now }
})

afterAll(() => {
  jest.useRealTimers()
})

beforeEach(() => {
  mockAggregate.mockClear()
  delete process.env.MEDIA_TRASH_RETENTION_DAYS
  organizations.getMediaRetention.mockResolvedValue(null)
  find = jest.spyOn(conversations, "mongoRequest").mockResolvedValue([])
  paginate = jest
    .spyOn(conversations, "mongoAggregatePaginate")
    .mockResolvedValue({ list: [], count: 0 })
  update = jest
    .spyOn(conversations, "mongoUpdateOne")
    .mockResolvedValue({ matchedCount: 1 })
})

afterEach(() => jest.restoreAllMocks())

describe("TRASH.isTrashed", () => {
  // Dates are read inside the test, once the clock is set
  test.each([
    [
      "a date that is over",
      () => moment().subtract(1, "minute").format(),
      true,
    ],
    ["the very date", () => moment().format(), true],
    ["a date to come", () => moment().add(1, "minute").format(), false],
    ["a removed date", () => null, false],
    ["no date", () => undefined, false],
  ])("%s", (_case, expiresAt, expected) => {
    expect(TRASH.isTrashed({ expiresAt: expiresAt() })).toBe(expected)
  })
})

describe("TRASH.retentionDays", () => {
  test("7 days when nothing is set", () => {
    expect(TRASH.retentionDays()).toBe(7)
  })

  test("reads MEDIA_TRASH_RETENTION_DAYS", () => {
    process.env.MEDIA_TRASH_RETENTION_DAYS = "7"

    expect(TRASH.retentionDays()).toBe(7)
  })

  test("0 empties the trash at the next run", () => {
    process.env.MEDIA_TRASH_RETENTION_DAYS = "0"

    expect(TRASH.purgeDate()).toBe(now)
  })

  test.each(["", "soon", "-3"])("falls back to 7 days on %j", (value) => {
    process.env.MEDIA_TRASH_RETENTION_DAYS = value

    expect(TRASH.retentionDays()).toBe(7)
  })
})

describe("a media in the trash leaves the listings", () => {
  test("the conversations of an organization", async () => {
    await conversations.listConvFromOrga(ORG, "user-1", ROLES.MEMBER, 1, {})

    expect(paginate.mock.calls[0][0].expiresAt).toEqual(outOfTrash)
  })

  test("the conversations being processed", async () => {
    await conversations.listProcessingConversations(ORG)

    expect(find.mock.calls[0][0].expiresAt).toEqual(outOfTrash)
  })

  test("the conversations shared with a user", async () => {
    await conversations.getByShare("user-1")
    await conversations.listSharedWithUser("user-1")

    expect(find.mock.calls[0][0].expiresAt).toEqual(outOfTrash)
    expect(find.mock.calls[1][0].expiresAt).toEqual(outOfTrash)
  })

  test("the favorites of a user", async () => {
    await conversations.listConvFromFavorite([CONV], {})

    expect(paginate.mock.calls[0][0].expiresAt).toEqual(outOfTrash)
  })

  test("the conversations picked by id, not to be deleted twice", async () => {
    await conversations.listConvFromConvIds(
      [CONV],
      ORG,
      "user-1",
      ROLES.MAINTAINER,
      RIGHTS.DELETE,
    )

    expect(paginate.mock.calls[0][0].expiresAt).toEqual(outOfTrash)
  })

  test("the count of a folder", async () => {
    await folders.countConversationsByFolderIds(
      ["folder-1"],
      ORG,
      "user-1",
      ROLES.MEMBER,
    )

    const [pipeline] = mockAggregate.mock.calls[0]
    expect(pipeline[0].$match.expiresAt).toEqual(outOfTrash)
  })

  test("the count of a tag", async () => {
    jest.spyOn(tags, "mongoRequest").mockResolvedValue([{ _id: "tag-1" }])

    await tags.getByOrgAndCategoryId(ORG, CATEGORY, true)

    const [pipeline] = mockAggregate.mock.calls[0]
    expect(pipeline[0].$match.expiresAt).toEqual(outOfTrash)
  })

  test("but still goes with its organization when it is deleted", async () => {
    await conversations.getByOrga(ORG)

    expect(find.mock.calls[0][0]).not.toHaveProperty("expiresAt")
  })
})

describe("the trash of an organization", () => {
  test("lists what the user may delete among the media in the trash", async () => {
    await conversations.listConvFromOrga(
      ORG,
      "user-1",
      ROLES.MEMBER,
      RIGHTS.DELETE,
      {},
      true,
    )

    const query = paginate.mock.calls[0][0]
    expect(query.expiresAt).toEqual(inTrash)
    expect(query.$or).toContainEqual({ owner: "user-1" })
    expect(query.$or[1]["organization.membersRight"]).toEqual({
      $bitsAnySet: RIGHTS.DELETE,
    })
  })

  test("picks by id the media to restore", async () => {
    await conversations.listConvFromConvIds(
      [CONV],
      ORG,
      "user-1",
      ROLES.MAINTAINER,
      RIGHTS.DELETE,
      {},
      true,
    )

    expect(paginate.mock.calls[0][0].expiresAt).toEqual(inTrash)
  })
})

describe("conversations.moveToTrash", () => {
  test("dates the media from now, only when it is not there yet", async () => {
    await conversations.moveToTrash(CONV)

    const [query, operator, values] = update.mock.calls[0]
    expect(query._id.toString()).toBe(CONV)
    expect(query.expiresAt).toEqual(outOfTrash)
    expect(operator).toBe("$set")
    expect(values).toEqual({ expiresAt: now })
  })
})

describe("conversations.restoreFromTrash", () => {
  test("removes the date of the media of the trash, whatever the retention", async () => {
    organizations.getMediaRetention.mockResolvedValue({
      value: 6,
      unit: "month",
    })
    const updateMany = jest
      .spyOn(conversations, "mongoUpdateMany")
      .mockResolvedValue({ matchedCount: 1 })

    await conversations.restoreFromTrash([CONV])

    const [query, operator, values] = updateMany.mock.calls[0]
    expect(query._id.$in.map(String)).toEqual([CONV])
    expect(query.expiresAt).toEqual(inTrash)
    expect(operator).toBe("$set")
    expect(values).toEqual({ expiresAt: null })
    expect(organizations.getMediaRetention).not.toHaveBeenCalled()
  })
})

describe("conversations.listTrashExpired", () => {
  test("asks for the media trashed for more than 7 days, without their text", async () => {
    await conversations.listTrashExpired(100)

    const [query, options] = find.mock.calls[0]
    expect(query).toEqual({
      expiresAt: { $lte: moment().subtract(7, "day").format() },
    })
    expect(options).toEqual({
      projection: { text: 0 },
      sort: { expiresAt: 1 },
      limit: 100,
    })
  })

  test("follows MEDIA_TRASH_RETENTION_DAYS", async () => {
    process.env.MEDIA_TRASH_RETENTION_DAYS = "7"

    await conversations.listTrashExpired(100)

    expect(find.mock.calls[0][0]).toEqual({
      expiresAt: { $lte: moment().subtract(7, "day").format() },
    })
  })
})
