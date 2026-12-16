jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({}))
jest.mock(`${process.cwd()}/lib/utility/axios`, () => ({
  get: jest.fn(),
}))
jest.mock(
  `${process.cwd()}/components/WebServer/config/express/rateLimiters`,
  () => ({ authFailLimiter: jest.fn() }),
)
jest.mock(
  `${process.cwd()}/components/WebServer/config/passport/token/public_generator`,
  () => ({}),
)

const axios = require(`${process.cwd()}/lib/utility/axios`)
const {
  switchQuickMeetingVisibility,
  formatQuickMeetingVisibility,
  createQuickMeeting,
  cleanPublicSessionContent,
  cleanPublicChannelContent,
} = require(
  `${process.cwd()}/components/WebServer/controllers/session/session.js`,
)
const quickMeeting = { id: "s1", owner: "me", visibility: "user" }
const shared = { ...quickMeeting, visibility: "user-public" }

beforeEach(() => {
  process.env.SESSION_API_ENDPOINT = "http://sessionapi/v1"
  jest.clearAllMocks()
  process.env.FRONTEND_DOMAIN = "https://studio.example"
})

describe("switchQuickMeetingVisibility", () => {
  async function run(sessions) {
    axios.get.mockResolvedValue({ sessions })
    const req = {
      url: "/api/organizations/org-1/quickMeeting/visibility",
      headers: {},
      params: { organizationId: "org-1" },
      payload: { data: { userId: "me" } },
    }
    const next = jest.fn()
    await switchQuickMeetingVisibility(req, next)
    return { req, next }
  }

  it("shares a private one, only its visibility is sent", async () => {
    const { req, next } = await run([quickMeeting])
    expect(next).toHaveBeenCalledWith()
    expect(req.url).toBe("/api/organizations/org-1/quickMeeting/s1")
    expect(req.body).toEqual({ visibility: "user-public" })
  })

  it("stops sharing a shared one", async () => {
    const { req } = await run([shared])
    expect(req.body).toEqual({ visibility: "user" })
  })

  it("never touches the one of another user", async () => {
    const { next } = await run([{ ...quickMeeting, owner: "other" }])
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }))
  })
})

test("the switch answers with the visibility and the url only", async () => {
  const answer = await formatQuickMeetingVisibility(JSON.stringify(shared))
  expect(JSON.parse(answer)).toEqual({
    id: "s1",
    visibility: "user-public",
    url: "https://studio.example/live/s1",
  })
})

test("a shared quick meeting still counts as the running one", async () => {
  axios.get.mockResolvedValue({ totalItems: 1 })
  const next = jest.fn()
  await createQuickMeeting({ payload: { data: { userId: "me" } } }, next)
  const { searchParams } = new URL(axios.get.mock.calls[0][0])
  expect(searchParams.get("visibility")).toBe("user,user-public")
  expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }))
})

describe("public link", () => {
  const readSession = (visibility) =>
    JSON.parse(
      cleanPublicSessionContent(
        JSON.stringify({ visibility, channels: [{ streamEndpoints: {} }] }),
      ),
    )
  const readChannel = (visibility) =>
    JSON.parse(
      cleanPublicChannelContent(
        JSON.stringify({ visibility, streamEndpoints: {} }),
      ),
    )

  it.each(["public", "user-public"])("opens a %s session", (visibility) => {
    expect(readSession(visibility)).toEqual({ visibility, channels: [{}] })
    expect(readChannel(visibility)).toEqual({ visibility })
  })

  it("refuses a quick meeting that is not shared", () => {
    expect(() => readSession("user")).toThrow()
    expect(() => readChannel("user")).toThrow()
  })
})
