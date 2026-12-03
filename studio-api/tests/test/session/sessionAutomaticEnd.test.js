// A session that nobody stops by hand (Scheduler end, quota guard) is stored
// and deleted like a manual stop. Without speech nothing is stored, the
// session is deleted all the same and its recording dropped.

jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: {
    create: jest.fn(async () => ({ insertedId: "conv-1" })),
  },
}))

jest.mock(`${process.cwd()}/lib/utility/axios`, () => ({
  put: jest.fn(async () => ({})),
  get: jest.fn(async () => mockSession),
  delete: jest.fn(async () => ({ success: true })),
}))

// offline.js -> generator.js -> music-metadata (ESM), not loadable by Jest
jest.mock(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/uploader/offline.js`,
  () => ({ sessionReq: jest.fn() }),
)

jest.mock(
  `${process.cwd()}/components/WebServer/controllers/files/store`,
  () => ({
    storeFile: jest.fn(),
    deleteSessionAudioFiles: jest.fn(async () => {}),
  }),
)

let mockSession

const axios = require(`${process.cwd()}/lib/utility/axios`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const { storeAndDeleteSession, endSession } = require(
  `${process.cwd()}/components/WebServer/controllers/session/conversation.js`,
)
const { deleteSessionAudioFiles } = require(
  `${process.cwd()}/components/WebServer/controllers/files/store`,
)

const OFFLINE_CHANNEL = {
  id: 7,
  name: "main",
  languages: ["fr-FR"],
  keepAudio: true,
  compressAudio: false,
  meta: { transcriptionService: { serviceName: "stt", lang: "fr-FR" } },
}

beforeEach(() => {
  jest.clearAllMocks()
  process.env.SESSION_API_ENDPOINT = "http://session-api"
  mockSession = {
    id: "sess-1",
    name: "@user1",
    organizationId: "org-1",
    channels: [],
  }
})

describe("storeAndDeleteSession", () => {
  test("stores the conversation, deletes the session and keeps its recording", async () => {
    mockSession.channels = [OFFLINE_CHANNEL]

    const stored = await storeAndDeleteSession(mockSession)

    expect(stored).toEqual({ insertedId: "conv-1" })
    expect(model.conversations.create).toHaveBeenCalledTimes(1)
    expect(axios.delete).toHaveBeenCalledWith(
      "http://session-api/sessions/sess-1",
    )
    expect(deleteSessionAudioFiles).not.toHaveBeenCalled()
  })

  test("without speech, deletes the session and drops its recording", async () => {
    const stored = await storeAndDeleteSession(mockSession)

    expect(stored).toBeUndefined()
    expect(model.conversations.create).not.toHaveBeenCalled()
    expect(axios.delete).toHaveBeenCalledWith(
      "http://session-api/sessions/sess-1",
    )
    expect(deleteSessionAudioFiles).toHaveBeenCalledWith("sess-1")
  })

  test("a session already deleted is not an error", async () => {
    axios.delete.mockRejectedValueOnce({ response: { status: 404 } })

    await expect(storeAndDeleteSession(mockSession)).resolves.toBeUndefined()
  })

  test("keeps the recording when the session could not be deleted", async () => {
    axios.delete.mockRejectedValueOnce({ response: { status: 500 } })

    await expect(storeAndDeleteSession(mockSession)).rejects.toEqual({
      response: { status: 500 },
    })
    expect(deleteSessionAudioFiles).not.toHaveBeenCalled()
  })
})

describe("endSession", () => {
  test("stops the session before storing and deleting it", async () => {
    mockSession.channels = [OFFLINE_CHANNEL]

    await endSession("sess-1")

    expect(axios.put).toHaveBeenCalledWith(
      "http://session-api/sessions/sess-1/stop?force=true&waitFinal=true",
      {},
      expect.any(Object),
    )
    expect(model.conversations.create).toHaveBeenCalledTimes(1)
    expect(axios.delete).toHaveBeenCalledWith(
      "http://session-api/sessions/sess-1",
    )
  })
})
