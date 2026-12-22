const model = require(`${process.cwd()}/lib/mongodb/models`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)

const { generateAudioDuration } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/utility`,
)

// Whole metadata: generateAudioDuration writes it back
const METRICS_PROJECTION = ["name", "locale", "type", "metadata"]

// A session audio has no duration until it is read from its file
async function readAudioDuration(conversation) {
  const audio = conversation.metadata?.audio
  if (!audio) return null

  if (
    audio.duration === 0 &&
    audio.filepath &&
    conversation.type.from_session_id !== undefined
  ) {
    await generateAudioDuration(conversation)
  }
  return audio.duration ?? null
}

async function listGenerations(conversationId) {
  const [generations, jobs] = (
    await Promise.all([
      model.conversationGenerations.listByConversationAndService(
        conversationId,
      ),
      model.conversationExport.getByConvId(conversationId, {
        jobId: 1,
        tokenMetrics: 1,
      }),
    ])
  ).map(throwIfError)
  const tokenMetricsByJob = new Map(
    jobs.map((job) => [job.jobId, job.tokenMetrics]),
  )

  return generations.map((generation) => ({
    generationId: generation.generationId,
    serviceId: generation.serviceId,
    serviceName: generation.serviceName,
    jobId: generation.jobId,
    status: generation.status,
    isCurrent: generation.isCurrent,
    createdAt: generation.createdAt,
    tokenMetrics: tokenMetricsByJob.get(generation.jobId) ?? null,
  }))
}

async function countChatUsage(conversationId) {
  const sessions = throwIfError(
    await model.chatSessions.getByConversation(conversationId),
  )
  const usage = { sessions: sessions.length, messages: 0, tokens: 0 }
  if (sessions.length === 0) return usage

  const [counted] = throwIfError(
    await model.chatMessages.countUsageBySessions(
      sessions.map((session) => session._id.toString()),
    ),
  )
  if (counted) {
    usage.messages = counted.messages
    usage.tokens = counted.tokens
  }
  return usage
}

function languageCode(language) {
  if (typeof language === "string") return language
  return language.candidate
}

function translationTarget(translation) {
  if (typeof translation === "string") return translation
  return translation.target
}

function describeChannel(channel) {
  return {
    channelId: channel.channelId,
    languages: (channel.languages || []).map(languageCode),
    translations: (channel.translations || []).map(translationTarget),
    mountedAt: channel.mountedAt,
    unmountedAt: channel.unmountedAt,
    activeDuration: channel.activeDuration,
  }
}

// Streaming times come from the activity log, kept one year
async function describeLive(conversation) {
  const sessionId = conversation.type.from_session_id
  if (!sessionId) return null

  const live = {
    sessionId,
    startTime: conversation.metadata?.channel?.channel_start_time ?? null,
    endTime: conversation.metadata?.channel?.channel_end_time ?? null,
    channels: [],
    totalStreamingTime: 0,
  }
  const activity = await model.activityLog.aggregateChannelMetrics(sessionId)
  if (activity) {
    live.channels = activity.channels.map(describeChannel)
    live.totalStreamingTime = activity.streaming.totalStreamingTime
  }
  return live
}

// Generations and chats also hang on the channels and translations of a media
async function describeConversation(conversation) {
  const conversationId = conversation._id.toString()
  const [children, audioDuration, generations, chat] = await Promise.all([
    model.conversations.getConversationFromParent(
      conversationId,
      METRICS_PROJECTION,
    ),
    readAudioDuration(conversation),
    listGenerations(conversationId),
    countChatUsage(conversationId),
  ])

  return {
    conversationId,
    name: conversation.name,
    type: conversation.type.mode,
    locale: conversation.locale,
    audioDuration,
    generations,
    chat,
    children: await Promise.all(
      throwIfError(children).map(describeConversation),
    ),
  }
}

async function collectMetrics(conversation) {
  const [metrics, live] = await Promise.all([
    describeConversation(conversation),
    describeLive(conversation),
  ])
  return { ...metrics, live }
}

module.exports = {
  METRICS_PROJECTION,
  collectMetrics,
}
