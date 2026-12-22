// The metrics of a media gather what is already stored about it: audio
// duration, live session, generations and chats, for a maintainer or above.

jest.mock("debug", () => () => () => {})

jest.mock(
  `${process.cwd()}/components/WebServer/controllers/conversation/utility`,
  () => ({ generateAudioDuration: jest.fn() }),
)
// Only the metrics controller is loaded for real
for (const controller of [
  "organizations",
  "member",
  "maintainer",
  "admin",
  "sso",
  "sessionNotice",
  "apiKey",
  "uploader/transcriptor",
  "uploader/offline",
  "uploader/import",
  "uploader/append",
]) {
  jest.mock(
    `${process.cwd()}/components/WebServer/routecontrollers/organizations/${controller}.js`,
    () => new Proxy({}, { get: () => () => {} }),
  )
}
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  conversations: {
    getById: jest.fn(),
    getConversationFromParent: jest.fn(),
  },
  conversationGenerations: { listByConversationAndService: jest.fn() },
  conversationExport: { getByConvId: jest.fn() },
  chatSessions: { getByConversation: jest.fn() },
  chatMessages: { countUsageBySessions: jest.fn() },
  activityLog: { aggregateChannelMetrics: jest.fn() },
}))

const model = require(`${process.cwd()}/lib/mongodb/models`)
const { generateAudioDuration } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/utility`,
)
const { collectMetrics, METRICS_PROJECTION } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/metrics`,
)
const { getConversationMetrics } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/conversationMetrics`,
)

const ORG = "org-1"
const NO_CHAT = { sessions: 0, messages: 0, tokens: 0 }

function media(id, overrides = {}) {
  return {
    _id: id,
    name: `media ${id}`,
    locale: "fr-FR",
    organization: { organizationId: ORG },
    type: { mode: "canonical" },
    metadata: { audio: { duration: 58.32, filepath: `audios/${id}.mp3` } },
    ...overrides,
  }
}

function mockRes() {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.send = jest.fn().mockReturnValue(res)
  return res
}

beforeEach(() => {
  jest.resetAllMocks()
  model.conversations.getConversationFromParent.mockResolvedValue([])
  model.conversationGenerations.listByConversationAndService.mockResolvedValue(
    [],
  )
  model.conversationExport.getByConvId.mockResolvedValue([])
  model.chatSessions.getByConversation.mockResolvedValue([])
  model.chatMessages.countUsageBySessions.mockResolvedValue([])
})

describe("collectMetrics", () => {
  test("an uploaded media has its audio duration and no live session", async () => {
    const metrics = await collectMetrics(media("c1"))

    expect(metrics).toEqual({
      conversationId: "c1",
      name: "media c1",
      type: "canonical",
      locale: "fr-FR",
      audioDuration: 58.32,
      generations: [],
      chat: NO_CHAT,
      children: [],
      live: null,
    })
    expect(model.activityLog.aggregateChannelMetrics).not.toHaveBeenCalled()
    expect(generateAudioDuration).not.toHaveBeenCalled()
  })

  test("a media without audio has no duration", async () => {
    const imported = await collectMetrics(media("c1", { metadata: {} }))
    expect(imported.audioDuration).toBeNull()

    const emptyAudio = await collectMetrics(
      media("c1", { metadata: { audio: {} } }),
    )
    expect(emptyAudio.audioDuration).toBeNull()
  })

  test("the duration of an audio transcribed from a url is kept", async () => {
    const metrics = await collectMetrics(
      media("c1", {
        metadata: { audio: { fromUrl: "https://x", duration: 12 } },
      }),
    )
    expect(metrics.audioDuration).toBe(12)
    expect(generateAudioDuration).not.toHaveBeenCalled()
  })

  test("a session audio still at 0 is read from its file", async () => {
    const conversation = media("c1", {
      type: { mode: "canonical", from_session_id: "session-1" },
      metadata: { audio: { duration: 0, filepath: "session_audio/s-1.mp3" } },
    })
    generateAudioDuration.mockImplementation(async (conv) => {
      conv.metadata.audio.duration = 620.5
      return conv
    })

    const metrics = await collectMetrics(conversation)

    expect(generateAudioDuration).toHaveBeenCalledWith(conversation)
    expect(metrics.audioDuration).toBe(620.5)
  })

  test("generations carry the token usage stored with their job", async () => {
    model.conversationGenerations.listByConversationAndService.mockResolvedValue(
      [
        {
          generationId: "g2",
          conversationId: "c1",
          organizationId: ORG,
          serviceId: "studio",
          serviceName: "Summary",
          jobId: "job-2",
          status: "completed",
          isCurrent: true,
          createdAt: "2026-12-18T10:00:00+01:00",
        },
        {
          generationId: "g1",
          serviceId: "studio",
          serviceName: "Summary",
          jobId: "job-1",
          status: "error",
          isCurrent: false,
          createdAt: "2026-12-17T10:00:00+01:00",
          error: "gateway down",
        },
      ],
    )
    model.conversationExport.getByConvId.mockResolvedValue([
      { jobId: "job-2", tokenMetrics: { totalTokens: 1500 } },
    ])

    const { generations } = await collectMetrics(media("c1"))

    expect(
      model.conversationGenerations.listByConversationAndService,
    ).toHaveBeenCalledWith("c1")
    expect(generations).toEqual([
      {
        generationId: "g2",
        serviceId: "studio",
        serviceName: "Summary",
        jobId: "job-2",
        status: "completed",
        isCurrent: true,
        createdAt: "2026-12-18T10:00:00+01:00",
        tokenMetrics: { totalTokens: 1500 },
      },
      {
        generationId: "g1",
        serviceId: "studio",
        serviceName: "Summary",
        jobId: "job-1",
        status: "error",
        isCurrent: false,
        createdAt: "2026-12-17T10:00:00+01:00",
        tokenMetrics: null,
      },
    ])
  })

  test("chats are counted over every session of the media", async () => {
    model.chatSessions.getByConversation.mockResolvedValue([
      { _id: "s1" },
      { _id: "s2" },
    ])
    model.chatMessages.countUsageBySessions.mockResolvedValue([
      { _id: null, messages: 6, tokens: 2360 },
    ])

    const { chat } = await collectMetrics(media("c1"))

    expect(model.chatSessions.getByConversation).toHaveBeenCalledWith("c1")
    expect(model.chatMessages.countUsageBySessions).toHaveBeenCalledWith([
      "s1",
      "s2",
    ])
    expect(chat).toEqual({ sessions: 2, messages: 6, tokens: 2360 })
  })

  test("chat sessions without any message count no message", async () => {
    model.chatSessions.getByConversation.mockResolvedValue([{ _id: "s1" }])

    const { chat } = await collectMetrics(media("c1"))

    expect(chat).toEqual({ sessions: 1, messages: 0, tokens: 0 })
  })

  test("a session media describes its live from the activity log", async () => {
    model.activityLog.aggregateChannelMetrics.mockResolvedValue({
      channels: [
        {
          channelId: 26,
          type: "microsoft",
          name: "transcriber profile",
          region: "francecentral",
          languages: [{ candidate: "en-GB" }, { candidate: "fr-FR" }],
          translations: ["es", { mode: "external", target: "de" }],
          mountedAt: ["2026-12-18T09:00:00.000Z"],
          unmountedAt: ["2026-12-18T09:10:20.000Z"],
          activeDuration: 620,
        },
        {
          channelId: 27,
          translations: null,
          mountedAt: [],
          unmountedAt: [],
          activeDuration: 0,
        },
      ],
      streaming: { totalChannels: 2, totalStreamingTime: 620 },
    })

    const { live } = await collectMetrics(
      media("c1", {
        type: { mode: "canonical", from_session_id: "session-1" },
        metadata: {
          channel: {
            channel_start_time: "2026-12-18T08:59:00.000Z",
            channel_end_time: "2026-12-18T09:11:00.000Z",
          },
        },
      }),
    )

    expect(model.activityLog.aggregateChannelMetrics).toHaveBeenCalledWith(
      "session-1",
    )
    expect(live).toEqual({
      sessionId: "session-1",
      startTime: "2026-12-18T08:59:00.000Z",
      endTime: "2026-12-18T09:11:00.000Z",
      channels: [
        {
          channelId: 26,
          languages: ["en-GB", "fr-FR"],
          translations: ["es", "de"],
          mountedAt: ["2026-12-18T09:00:00.000Z"],
          unmountedAt: ["2026-12-18T09:10:20.000Z"],
          activeDuration: 620,
        },
        {
          channelId: 27,
          languages: [],
          translations: [],
          mountedAt: [],
          unmountedAt: [],
          activeDuration: 0,
        },
      ],
      totalStreamingTime: 620,
    })
  })

  test("a session gone from the activity log keeps its dates only", async () => {
    model.activityLog.aggregateChannelMetrics.mockResolvedValue({
      channels: [],
      streaming: { totalChannels: 0, totalStreamingTime: 0 },
    })

    const { live } = await collectMetrics(
      media("c1", {
        type: { mode: "canonical", from_session_id: "session-1" },
        metadata: { channel: { channel_start_time: "2026-12-18T08:59:00Z" } },
      }),
    )

    expect(live).toEqual({
      sessionId: "session-1",
      startTime: "2026-12-18T08:59:00Z",
      endTime: null,
      channels: [],
      totalStreamingTime: 0,
    })
  })

  test("channels and translations are described under their parent", async () => {
    const channel = media("channel", {
      locale: ["fr-FR"],
      type: { mode: "child", from_session_id: "session-1" },
      metadata: { audio: { duration: 300, filepath: "audios/channel.mp3" } },
    })
    const translation = media("translation", {
      locale: "en",
      type: { mode: "translation", from_session_id: "session-1" },
      metadata: {},
    })
    model.conversations.getConversationFromParent.mockImplementation(
      async (parentId) => {
        if (parentId === "parent") return [channel]
        if (parentId === "channel") return [translation]
        return []
      },
    )
    model.chatSessions.getByConversation.mockImplementation(async (id) => {
      if (id === "translation") return [{ _id: "s1" }]
      return []
    })
    model.chatMessages.countUsageBySessions.mockResolvedValue([
      { _id: null, messages: 2, tokens: 800 },
    ])
    model.activityLog.aggregateChannelMetrics.mockResolvedValue({
      channels: [],
      streaming: { totalStreamingTime: 0 },
    })

    const metrics = await collectMetrics(
      media("parent", {
        type: { mode: "canonical", from_session_id: "session-1" },
        metadata: {},
      }),
    )

    expect(model.conversations.getConversationFromParent).toHaveBeenCalledWith(
      "parent",
      METRICS_PROJECTION,
    )
    expect(metrics.audioDuration).toBeNull()
    expect(metrics.children).toEqual([
      {
        conversationId: "channel",
        name: "media channel",
        type: "child",
        locale: ["fr-FR"],
        audioDuration: 300,
        generations: [],
        chat: NO_CHAT,
        children: [
          {
            conversationId: "translation",
            name: "media translation",
            type: "translation",
            locale: "en",
            audioDuration: null,
            generations: [],
            chat: { sessions: 1, messages: 2, tokens: 800 },
            children: [],
          },
        ],
      },
    ])
    // The session is described once, on the asked conversation
    expect(model.activityLog.aggregateChannelMetrics).toHaveBeenCalledTimes(1)
  })

  test("a model error is not answered as empty metrics", async () => {
    model.conversationGenerations.listByConversationAndService.mockResolvedValue(
      new Error("mongo down"),
    )

    await expect(collectMetrics(media("c1"))).rejects.toThrow("mongo down")
  })
})

describe("GET /organizations/:organizationId/conversations/:conversationId/metrics", () => {
  function mockReq(organizationId = ORG) {
    return { params: { organizationId, conversationId: "c1" } }
  }

  test("answers the metrics of a media of the organization", async () => {
    model.conversations.getById.mockResolvedValue([media("c1")])
    const res = mockRes()
    const next = jest.fn()

    await getConversationMetrics(mockReq(), res, next)

    expect(model.conversations.getById).toHaveBeenCalledWith("c1", [
      ...METRICS_PROJECTION,
      "organization",
    ])
    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.send).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: "c1", audioDuration: 58.32 }),
    )
  })

  test("a media of another organization answers as a missing one", async () => {
    model.conversations.getById.mockResolvedValue([media("c1")])
    const res = mockRes()
    const next = jest.fn()

    await getConversationMetrics(mockReq("org-2"), res, next)

    expect(next.mock.calls[0][0]).toMatchObject({
      name: "ConversationNotFound",
      status: 404,
    })
    expect(res.send).not.toHaveBeenCalled()
    expect(
      model.conversationGenerations.listByConversationAndService,
    ).not.toHaveBeenCalled()
  })

  test("a missing media is a 404", async () => {
    model.conversations.getById.mockResolvedValue([])
    const next = jest.fn()

    await getConversationMetrics(mockReq(), mockRes(), next)

    expect(next.mock.calls[0][0]).toMatchObject({ status: 404 })
  })

  test("the route is open to the maintainers who can read the media", () => {
    const routes = require(
      `${process.cwd()}/components/WebServer/routes/api/organization/organizations.js`,
    )({})

    expect(routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "/:organizationId/conversations/:conversationId/metrics",
          method: "get",
          requireAuth: true,
          requireConversationReadAccess: true,
          requireOrganizationMaintainerAccess: true,
        }),
      ]),
    )
  })

  test("the metrics do not read the transcription text", () => {
    expect(METRICS_PROJECTION).not.toContain("text")
    expect(METRICS_PROJECTION).toContain("metadata")
  })
})
