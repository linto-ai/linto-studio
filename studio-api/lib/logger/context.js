const debug = require("debug")("linto:lib:logger:context")

const axios = require(`${process.cwd()}/lib/utility/axios`)
const model = require(`${process.cwd()}/lib/mongodb/models`)

const P_ROLE = require(`${process.cwd()}/lib/dao/users/platformRole`)
const O_ROLE = require(`${process.cwd()}/lib/dao/organization/roles`)

const SOCKET_EVENTS = require(`${process.cwd()}/lib/dao/log/socketEvent`)

const DEFAULT_LEVEL = "info"

const cache = {
  users: {},
  organizations: {},
  sessions: {},
  conversations: {},
}

async function storeCacheUser(userId) {
  if (cache.users[userId]) return cache.users[userId]

  const user = (
    await model.users.getByIdFilter(userId, {
      firstname: 1,
      lastname: 1,
      email: 1,
      type: 1,
    })
  )[0]
  if (!user) return null

  return (cache.users[userId] = {
    lastname: user.lastname,
    firstname: user.firstname,
    email: user.email,
    type: user.type,
  })
}

async function storeCacheConversation(conversationId) {
  if (cache.conversations[conversationId])
    return cache.conversations[conversationId]

  const conversation = (await model.conversations.getById(conversationId))[0]
  return (cache.conversations[conversationId] = {
    name: conversation.name,
    organizationId: conversation.organization.organizationId,
    duration: conversation?.metadata?.audio?.duration || 0,
    transcription: {
      ...(conversation?.metadata?.transcription || {}),
    },
  })
}

async function storeCacheOrganization(organizationId) {
  if (cache.organizations[organizationId])
    return cache.organizations[organizationId]

  const organization = (await model.organizations.getById(organizationId))[0]
  return (cache.organizations[organizationId] = {
    name: organization.name,
    description: organization.description,
  })
}

async function storeCacheSession(sessionId) {
  if (cache.sessions[sessionId]) return cache.sessions[sessionId]

  const session = await axios.get(
    process.env.SESSION_API_ENDPOINT + `/sessions/${sessionId}`,
  )
  return (cache.sessions[sessionId] = {
    sessionId: sessionId,
    name: session.name,
    organizationId: session.organizationId,
    visibility: session.visibility,
  })
}

function defineScope(url = "") {
  if (!url) return "unknown"

  const parts = url.toLowerCase().split("/").filter(Boolean)
  if (parts[0] === "auth") return "authenticate"
  if (["tokens"].some((u) => url?.includes(u))) return "tokens"
  if (parts[1] === "administration" || parts[1] === "transcriber_profiles")
    return "platform"
  if (parts[1] === "sessions") return "resource"

  const orgIndex = parts.indexOf("organizations")
  const hasOrganization = orgIndex !== -1 && parts[orgIndex + 1]

  const userIndex = parts.indexOf("users")
  const hasUser = userIndex !== -1 && parts[userIndex + 1]

  const hasDeeperResource =
    (hasOrganization && parts.length > orgIndex + 2) ||
    (hasUser && parts.length > userIndex + 2)

  const hasIdSegment = parts.some((p) => /^[0-9a-f]{6,}$|^\d+$|^{.+}$/i.test(p))
  const looksLikeResource =
    hasDeeperResource || (!hasOrganization && !hasUser && hasIdSegment)

  if (looksLikeResource) return "resource"
  if (hasOrganization) return "organization"
  if (hasUser) return "user"
  return "unknown"
}

function getClientIp(req) {
  const xForwardedFor = req.headers["x-forwarded-for"]
  if (xForwardedFor) return xForwardedFor.split(",")[0].trim()
  return (
    req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || null
  )
}

function formatError(error) {
  let normalizedMessage, errorContext

  if (error instanceof Error) {
    normalizedMessage = error.message
    errorContext = {
      name: error.name,
      stack: error.stack,
    }
  } else if (typeof message === "object" && error !== null) {
    normalizedMessage = JSON.stringify(error)
  } else {
    normalizedMessage = error || null
  }

  return { normalizedMessage, errorContext }
}

function logError(message, err, context = {}) {
  return {
    source: "system",
    level: "error",
    message,
    error: { name: err.name, stack: err.stack },
    context,
    timestamp: new Date().toISOString(),
  }
}

class LoggerContext {
  constructor() {
    if (LoggerContext.instance) {
      return LoggerContext.instance
    }
    LoggerContext.instance = this
  }

  async createContext(
    req,
    message,
    { source = "webserver", level = DEFAULT_LEVEL } = {},
  ) {
    try {
      const context = { source, level, timestamp: new Date().toISOString() }

      let { normalizedMessage, errorContext } = formatError(message)
      if (normalizedMessage) context.message = normalizedMessage
      if (errorContext) context.error = errorContext

      if (req?.method && req?.url) {
        context.http = {
          method: req.method,
          url: req.originalUrl || req.url,
          // body: Object.keys(req.body || {}).length ? req.body : null,
          status: req.res?.statusCode || null,
        }
        if (req.method === "DELETE" && Object.keys(req.body || {}).length) {
          context.http.body = req.body
        }
        context.scope = defineScope(context.http.url)
        if (context.scope === "authenticate" && req.url === "/auth/login") {
          context.http.ip = getClientIp(req)
        }
      }

      if (req?.payload?.data?.userId) {
        const userId = req.payload.data.userId
        const roleValue = req?.payload?.data?.role || null

        await storeCacheUser(userId) // Ensure user is cached
        context.user = {
          id: userId || null,
          tokenId: req.payload.data.tokenId || null,
          role: {
            value: roleValue || null,
            name: P_ROLE.print(roleValue || null),
          },
          info: cache.users[userId],
        }

        const adminId = req.payload.data.adminId
        if (adminId) {
          await storeCacheUser(adminId)
          context.user.impersonatedBy = {
            id: adminId,
            info: cache.users[adminId],
          }
        }
      }
      if (req?.params?.organizationId) {
        const organizationId = req.params.organizationId
        const orgRoleValue = req?.userRole || null

        await storeCacheOrganization(organizationId) // Ensure organization is cached
        context.organization = {
          id: organizationId,
          role: {
            value: orgRoleValue || null,
            name: O_ROLE.print(orgRoleValue || null),
          },
          info: cache.organizations[organizationId],
        }
      }

      return context
    } catch (err) {
      return logError(`Error creating log context from ${source}`, err, {
        http: req?.method
          ? {
              method: req.method,
              url: req.originalUrl || req.url,
            }
          : undefined,
        user: req?.payload?.data?.userId
          ? {
              id: req.payload.data.userId,
            }
          : undefined,
        organization: req?.params?.organizationId
          ? {
              id: req.params.organizationId,
            }
          : undefined,
      })
    }
  }

  async createSocketContext(
    socket,
    socketEvent,
    { source = "socketio", level = DEFAULT_LEVEL, activity = "session" } = {},
  ) {
    try {
      const visitorId = socket?.handshake?.auth?.visitorId || null

      const context = {
        source,
        level,
        scope: "resource",
        activity,
        socket: {
          id: socket.id,
          ...(visitorId && { visitorId }),
          connectionCount: 1,
          totalWatchTime: 0,
        },
        timestamp: new Date().toISOString(),
      }

      switch (socketEvent.action) {
        case SOCKET_EVENTS.JOIN:
          context.socket.lastJoinedAt = context.timestamp
          break
        case SOCKET_EVENTS.LEAVE:
        case SOCKET_EVENTS.DISCONNECT:
          context.socket.lastLeftAt = context.timestamp
          if (socketEvent.reason) {
            context.socket.disconnectReason = socketEvent.reason
          }
          break
      }

      if (socketEvent.error) {
        const { normalizedMessage, errorContext } = formatError(
          socketEvent.error,
        )
        if (normalizedMessage) context.message = normalizedMessage
        if (errorContext) context.error = errorContext
      }

      if (socketEvent.userId) {
        await storeCacheUser(socketEvent.userId) // Ensure user is cached

        context.user = {
          id: socketEvent.userId || null,
          info: cache.users[socketEvent.userId],
        }
      } else {
        context.user = { id: null, info: { email: "Temporary user" } }
      }

      if (socketEvent.from === "session") {
        const [sessionId] = socketEvent.sessionId.split("/")
        const session = await storeCacheSession(sessionId)
        context.session = session

        if (session.organizationId) {
          await storeCacheOrganization(session.organizationId)
          context.organization = {
            id: session.organizationId,
            info: cache.organizations[session.organizationId],
          }
        }

        context.message = `${socket.id} ${socketEvent.action} ${sessionId}`
      } else if (socketEvent.from === "organization") {
        await storeCacheOrganization(socketEvent.organizationId)

        context.organization = {
          id: socketEvent.organizationId,
          info: cache.organizations[socketEvent.organizationId],
        }
        context.message = socketEvent.message
      } else if (socketEvent.from === "socket") {
        context.message = socketEvent.message
      }

      return context
    } catch (err) {
      return logError(`Error creating log context from ${source}`, err)
    }
  }

  async createLlmContext(
    req,
    payload,
    { source = "webserver", level = DEFAULT_LEVEL, activity = "llm" } = {},
  ) {
    try {
      const context = await this.createContext(req)
      context.activity = activity

      const conversation = await storeCacheConversation(
        payload.conversationExport.convId,
      )
      if (!context.organization) {
        await storeCacheOrganization(conversation.organizationId)
        context.organization = {
          id: conversation.organizationId,
          info: cache.organizations[conversation.organizationId],
        }
      }

      context.llm = {
        conversation: {
          id: payload.conversationExport.convId,
          name: conversation.name,
        },
        query: payload.query,
        jobId: payload.jobId,
        contentLength: payload.contentLength,
      }

      return context
    } catch (err) {
      return logError(`Error creating log context for ${activity}`, err)
    }
  }

  async createTranscriptionContext(
    req,
    payload,
    {
      source = "webserver",
      level = DEFAULT_LEVEL,
      activity = "transcription",
    } = {},
  ) {
    try {
      const context = await this.createContext(req)
      context.activity = activity

      const conversation = await storeCacheConversation(payload.conversationId)
      context.transcription = {
        conversationId: payload.conversationId,
        name: conversation.name,
        duration: conversation.duration || 0,
        jobId: payload.jobId,
        transcription: conversation.transcription,
      }

      return context
    } catch (err) {
      return logError(`Error creating log context for ${activity}`, err)
    }
  }

  // A media deleted for good once its days in the trash are over, listed with
  // the activity of its organization
  async createRetentionContext(req, conversation) {
    try {
      const context = await this.createContext(
        req,
        `Media ${conversation._id} deleted: in the trash since ${conversation.expiresAt}`,
      )
      context.scope = "resource"
      context.activity = "retention"

      const organizationId = conversation.organization.organizationId
      await storeCacheOrganization(organizationId)
      context.organization = {
        id: organizationId,
        info: cache.organizations[organizationId],
      }

      context.retention = {
        conversationId: conversation._id.toString(),
        name: conversation.name,
        expiresAt: conversation.expiresAt,
      }

      return context
    } catch (err) {
      return logError("Error creating log context for retention", err)
    }
  }

  async createSystemContext(
    message,
    { source = "system", level = DEFAULT_LEVEL } = {},
  ) {
    return {
      message,
      source,
      level,
      timestamp: new Date().toISOString(),
    }
  }

  // SaaS / billing product-life event emitted by the linto-saas plugin
  // (subscription lifecycle, payments, seats, comp toggle, quota/plan denials).
  // Stored as activity:"saas", scope:"billing" so the backoffice activity log
  // can surface it in a dedicated "Facturation" tab. Org/user enrichment is
  // best-effort: a missing org or user must never drop the event.
  async createSaasContext(event = {}) {
    try {
      const {
        action,
        level = DEFAULT_LEVEL,
        organizationId,
        actorUserId,
        data = {},
        message,
        ts,
      } = event

      const context = {
        source: "saas",
        level,
        scope: "billing",
        activity: "saas",
        action: action || "unknown",
        saas: data || {},
        timestamp: ts || new Date().toISOString(),
      }
      if (message) context.message = message

      if (actorUserId) {
        let info = null
        try {
          info = await storeCacheUser(actorUserId)
        } catch (_) {
          /* user lookup failed -> keep the id, drop the info */
        }
        context.user = {
          id: actorUserId,
          info: info || cache.users[actorUserId] || null,
        }
      }

      if (organizationId) {
        let info = null
        try {
          info = await storeCacheOrganization(organizationId)
        } catch (_) {
          /* org lookup failed -> keep the id, drop the info */
        }
        context.organization = {
          id: String(organizationId),
          info: info || cache.organizations[organizationId] || null,
        }
      }

      return context
    } catch (err) {
      return logError("Error creating saas log context", err)
    }
  }

  _sanitizeTranscriberProfile(transcriberProfile) {
    if (!transcriberProfile?.config) return {}

    // Copy config but exclude sensitive 'key' and redundant 'availableTranslations' fields
    const { key, availableTranslations, ...safeConfig } =
      transcriberProfile.config
    return safeConfig
  }

  async createChannelContext(
    session,
    channel,
    action,
    { source = "mqtt", level = DEFAULT_LEVEL, activity = "channel" } = {},
  ) {
    try {
      const context = {
        source,
        level,
        scope: "resource",
        activity,
        action,
        timestamp: new Date().toISOString(),

        session: {
          sessionId: session.id,
          name: session.name,
          organizationId: session.organizationId,
          visibility: session.visibility,
        },

        channel: {
          channelId: channel.id,
          translations: channel.translations,
          ...this._sanitizeTranscriberProfile(channel.transcriberProfile),
        },
      }

      if (session.organizationId) {
        await storeCacheOrganization(session.organizationId)
        context.organization = {
          id: session.organizationId,
          info: cache.organizations[session.organizationId],
        }
      }

      return context
    } catch (err) {
      return logError(`Error creating channel context from ${source}`, err)
    }
  }
}

module.exports = new LoggerContext()
