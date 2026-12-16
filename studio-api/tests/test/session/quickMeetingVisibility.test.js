// A quick meeting is "user", or "user-public" once its owner shares it. Only
// the quickMeeting routes write these visibilities, and a quick meeting is
// read and managed by its owner only (others follow a shared one through its
// public link).

jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({}))
jest.mock(`${process.cwd()}/lib/utility/axios`, () => ({
  get: jest.fn(async () => mockGetResult),
}))
jest.mock(
  `${process.cwd()}/components/WebServer/config/express/rateLimiters`,
  () => ({ authFailLimiter: jest.fn() }),
)
jest.mock(
  `${process.cwd()}/components/WebServer/config/passport/token/public_generator`,
  () => ({}),
)

let mockGetResult

const axios = require(`${process.cwd()}/lib/utility/axios`)
const {
  restrictQuickMeetingVisibilityUpdate,
  createQuickMeeting,
  forceQueryParams,
  refuseQuickMeetingVisibility,
  checkManagedSession,
  hideOthersQuickMeeting,
  filterPrivateSessions,
  cleanPublicSessionContent,
  cleanPublicChannelContent,
} = require(
  `${process.cwd()}/components/WebServer/controllers/session/session.js`,
)

function buildRequest(body, userId = "user-1") {
  return {
    body,
    query: {},
    params: { organizationId: "org-1", id: "sess-1" },
    payload: { data: { userId } },
  }
}

async function runBeforeResult(handler, req) {
  const next = jest.fn()
  await handler(req, next)
  return next
}

beforeEach(() => {
  jest.clearAllMocks()
  mockGetResult = {
    id: "sess-1",
    name: "@user-1",
    owner: "user-1",
    organizationId: "org-1",
    visibility: "user",
  }
})

describe("restrictQuickMeetingVisibilityUpdate", () => {
  test("lets the owner share their quick meeting, visibility only", async () => {
    const req = buildRequest({ visibility: "user-public", owner: "user-2" })

    const next = await runBeforeResult(
      restrictQuickMeetingVisibilityUpdate,
      req,
    )

    expect(next).toHaveBeenCalledWith()
    expect(req.body).toEqual({ visibility: "user-public" })
  })

  test("lets the owner stop sharing it", async () => {
    mockGetResult.visibility = "user-public"
    const req = buildRequest({ visibility: "user" })

    const next = await runBeforeResult(
      restrictQuickMeetingVisibilityUpdate,
      req,
    )

    expect(next).toHaveBeenCalledWith()
    expect(req.body).toEqual({ visibility: "user" })
  })

  test("refuses a visibility outside the quick meeting ones", async () => {
    for (const visibility of ["public", "private", "organization", undefined]) {
      const next = await runBeforeResult(
        restrictQuickMeetingVisibilityUpdate,
        buildRequest({ visibility }),
      )
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 400 }),
      )
    }
    expect(axios.get).not.toHaveBeenCalled()
  })

  test("refuses the quick meeting of another user, whatever its name", async () => {
    mockGetResult.owner = "user-2"

    const next = await runBeforeResult(
      restrictQuickMeetingVisibilityUpdate,
      buildRequest({ visibility: "user-public" }),
    )

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }))
  })

  test("refuses a Sessions-mode session, even owned and named @userId", async () => {
    mockGetResult.visibility = "organization"

    const next = await runBeforeResult(
      restrictQuickMeetingVisibilityUpdate,
      buildRequest({ visibility: "user-public" }),
    )

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }))
  })

  test("refuses a session of another organization", async () => {
    mockGetResult.organizationId = "org-2"

    const next = await runBeforeResult(
      restrictQuickMeetingVisibilityUpdate,
      buildRequest({ visibility: "user-public" }),
    )

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }))
  })
})

describe("quick meeting lookups", () => {
  test("the duplicate check only counts quick meeting visibilities", async () => {
    mockGetResult = { totalItems: 1 }

    const next = await runBeforeResult(
      createQuickMeeting,
      buildRequest({ channels: [{}] }),
    )

    expect(axios.get.mock.calls[0][0]).toContain("visibility=user,user-public")
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }))
  })

  test("fetching one's quick meeting only matches quick meeting visibilities", async () => {
    const req = buildRequest({})

    await runBeforeResult(forceQueryParams, req)

    expect(req.query.visibility).toBe("user,user-public")
    expect(req.query.searchName).toBe("@user-1")
  })

  test("a created quick meeting is private to its owner", async () => {
    const req = buildRequest({ channels: [{}], visibility: "public" })

    await runBeforeResult(forceQueryParams, req)

    expect(req.body.visibility).toBe("user")
  })
})

describe("refuseQuickMeetingVisibility", () => {
  test("Sessions-mode routes cannot write a quick meeting visibility", async () => {
    for (const visibility of ["user", "user-public"]) {
      const next = await runBeforeResult(
        refuseQuickMeetingVisibility,
        buildRequest({ visibility }),
      )
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 403 }),
      )
    }
  })

  test("lets the other visibilities and a body without one through", async () => {
    for (const body of [{ visibility: "public" }, { name: "room" }, {}]) {
      const next = await runBeforeResult(
        refuseQuickMeetingVisibility,
        buildRequest(body),
      )
      expect(next).toHaveBeenCalledWith()
    }
  })
})

describe("checkManagedSession", () => {
  test("lets the owner manage their quick meeting", async () => {
    const next = await runBeforeResult(checkManagedSession, buildRequest({}))
    expect(next).toHaveBeenCalledWith()
  })

  test("refuses the quick meeting of someone else", async () => {
    mockGetResult.visibility = "user-public"

    const next = await runBeforeResult(
      checkManagedSession,
      buildRequest({}, "manager-1"),
    )

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }))
  })

  test("lets a meeting manager manage a Sessions-mode session", async () => {
    mockGetResult.visibility = "organization"

    const next = await runBeforeResult(
      checkManagedSession,
      buildRequest({}, "manager-1"),
    )

    expect(next).toHaveBeenCalledWith()
  })

  test("refuses a session of another organization", async () => {
    mockGetResult = { ...mockGetResult, organizationId: "org-2" }

    const next = await runBeforeResult(checkManagedSession, buildRequest({}))

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }))
  })
})

describe("hideOthersQuickMeeting", () => {
  test("the owner reads their quick meeting", async () => {
    const json = JSON.stringify(mockGetResult)
    expect(await hideOthersQuickMeeting(json, buildRequest({}))).toBe(json)
  })

  test("another member does not, even a shared one", async () => {
    const json = JSON.stringify({ ...mockGetResult, visibility: "user-public" })
    await expect(
      hideOthersQuickMeeting(json, buildRequest({}, "user-2")),
    ).rejects.toMatchObject({ status: 403 })
  })

  test("Sessions-mode sessions are left as they are", async () => {
    const json = JSON.stringify({ ...mockGetResult, visibility: "private" })
    expect(await hideOthersQuickMeeting(json, buildRequest({}, "user-2"))).toBe(
      json,
    )
  })
})

describe("filterPrivateSessions", () => {
  const sessions = [
    { id: "own-quick", owner: "user-1", visibility: "user" },
    { id: "other-quick", owner: "user-2", visibility: "user" },
    { id: "other-shared", owner: "user-2", visibility: "user-public" },
    { id: "other-private", owner: "user-2", visibility: "private" },
    { id: "organization", owner: "user-2", visibility: "organization" },
  ]

  async function listedIds(userRole) {
    const req = { ...buildRequest({}), userRole }
    const json = JSON.stringify({ sessions, totalItems: sessions.length })
    const body = JSON.parse(await filterPrivateSessions(json, req))
    return { ids: body.sessions.map((s) => s.id), total: body.totalItems }
  }

  test("a member sees none of the quick meetings or private sessions of others", async () => {
    expect(await listedIds(1)).toEqual({
      ids: ["own-quick", "organization"],
      total: 2,
    })
  })

  test("a meeting manager sees private sessions, still not others' quick meetings", async () => {
    expect(await listedIds(4)).toEqual({
      ids: ["own-quick", "other-private", "organization"],
      total: 3,
    })
  })
})

describe("public link", () => {
  test("a shared quick meeting is readable through it", () => {
    const session = { visibility: "user-public", channels: [{}] }
    expect(
      JSON.parse(cleanPublicSessionContent(JSON.stringify(session))),
    ).toEqual(session)
    const channel = { visibility: "user-public", streamEndpoints: {} }
    expect(
      JSON.parse(cleanPublicChannelContent(JSON.stringify(channel))),
    ).toEqual({ visibility: "user-public" })
  })

  test("a quick meeting not shared is not", () => {
    const session = { visibility: "user", channels: [] }
    expect(() => cleanPublicSessionContent(JSON.stringify(session))).toThrow()
    expect(() =>
      cleanPublicChannelContent(JSON.stringify({ visibility: "user" })),
    ).toThrow()
  })
})
