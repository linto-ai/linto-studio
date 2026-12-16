const debug = require("debug")("linto:components:IoHandler:index")
const jwt = require("jsonwebtoken")
const Component = require(`../component.js`)
const socketIO = require("socket.io")
const { createAdapter } = require("@socket.io/redis-adapter")
const { createClient } = require("redis")
const axios = require(`${process.cwd()}/lib/utility/axios`)
const LogManager = require(`${process.cwd()}/lib/logger/manager`)
const { computeCorsOptions } = require(`${process.cwd()}/lib/corsOrigin`)

const model = require(`${process.cwd()}/lib/mongodb/models`)
const SOCKET_EVENTS = require(`${process.cwd()}/lib/dao/log/socketEvent`)
const VISIBILITIES = require(`${process.cwd()}/lib/dao/session/visibilities`)

const { diffSessions, groupSessionsByOrg, stripStreamSecrets } = require(
  `${process.cwd()}/components/IoHandler/controllers/SessionHandling`,
)
const { watchConversation } = require(
  `${process.cwd()}/components/IoHandler/controllers/ConversationHandling`,
)

const auth_middlewares = require(
  `${process.cwd()}/components/WebServer/config/passport/middleware`,
)
const { sessionSocketAccess, checkSocketOrganizationAccess } = require(
  `${process.cwd()}/components/WebServer/middlewares/access/organization.js`,
)

const PUBLIC_SESSION_ROOM_PREFIX = "public_session/"

function denySocket(socket) {
  socket.emit("unauthorized")
  socket.disconnect(true)
  return false
}

async function validatePublicSessionToken(socket, orgaId) {
  const token = socket.handshake?.auth?.token
  if (!token) return null

  try {
    const decoded = jwt.decode(token)
    if (!decoded?.data?.fromPublic) return null
    if (decoded?.data?.organizationId !== orgaId) return null

    const auth = await auth_middlewares.checkSocket(socket)
    return auth?.sessionId || null
  } catch (err) {
    debug(`[Session] Invalid public token: ${err.message}`)
    return null
  }
}

async function checkSocketAccess(socket, roomId) {
  const sessionRoomId = roomId.split("/")[0]

  try {
    const sessionRes = await axios.get(
      `${process.env.SESSION_API_ENDPOINT}/sessions/${sessionRoomId}`,
    )
    const session = sessionRes?.data ?? sessionRes

    const { isAuth, userId, sessionId } =
      await auth_middlewares.checkSocket(socket)

    const protectedSession =
      await model.sessionData.getBySessionId(sessionRoomId)
    const hasPassword =
      protectedSession?.[0]?.password && protectedSession.length > 0

    // Determine session access
    let allowed = false

    if (VISIBILITIES.isPublicLink(session.visibility) && !hasPassword) {
      allowed = true
    } else if (!isAuth) {
      denySocket(socket)
      return { allowed: false, userId: undefined }
    } else if (
      VISIBILITIES.isPublicLink(session.visibility) &&
      sessionId === session.id &&
      hasPassword
    ) {
      allowed = true
    } else if (VISIBILITIES.isQuickMeeting(session.visibility)) {
      // A quick meeting not shared is followed by its owner only
      allowed = session.owner === userId
    } else if (await sessionSocketAccess(session, userId)) {
      allowed = true
    } else if (session.visibility === "private" && session.owner === userId) {
      allowed = true
    }

    if (!allowed) {
      denySocket(socket)
      return { allowed: false, userId: undefined }
    }

    // Determine org access (separate from session access)
    let organizationId = undefined
    if (isAuth && userId && session.organizationId) {
      const orgAccess = await model.organizations.getByIdAndUser(
        session.organizationId,
        userId,
      )
      if (orgAccess && orgAccess.length > 0) {
        organizationId = session.organizationId
      }
    }

    return { allowed: true, userId, organizationId }
  } catch (err) {
    LogManager.logSocketEvent(
      socket,
      {
        action: SOCKET_EVENTS.UNAUTHORIZED,
        message: `Unauthorized client connected : ${socket.id}`,
        error: err,
        from: "socket",
      },
      { level: "error" },
    )
    denySocket(socket)
    return { allowed: false, userId: undefined }
  }
}

class IoHandler extends Component {
  constructor(app) {
    super(app, "WebServer") // Relies on a WebServer component to be registrated
    this.id = this.constructor.name
    this.app = app

    this.rooms = {}
    this.orgas = {}
    this.medias = {}
    this.sessionsCache = {}
    this.memorySessions = {}
    this.memoryMedias = {}

    // Same origins as the REST API (lib/corsOrigin.js); only the HTTP
    // transport (long-polling) is subject to CORS, not the WebSocket one.
    const corsOptions = computeCorsOptions(process.env.CORS_API_WHITELIST)
    this.io = socketIO(this.app.components["WebServer"].httpServer, {
      ...(corsOptions && {
        cors: { ...corsOptions, methods: ["GET", "POST"], credentials: true },
      }),
    })

    // Register socket.io's engine on WebServer's shared upgrade router; this
    // also drops engine.io's auto-installed upgrade listener.
    this.app.components["WebServer"].registerUpgradeHandler(
      "/socket.io",
      (req, socket, head) => this.io.engine.handleUpgrade(req, socket, head),
    )

    this.io.use(auth_middlewares.isAuthenticateSocket) // Used initialy to require authentication, disabling annonymous sessions
    this.io.on("connection", (socket) => {
      LogManager.logSocketEvent(socket, {
        action: SOCKET_EVENTS.CONNECTING,
        message: `New client connected : ${socket.id}`,
        from: "socket",
      })

      if (
        !this.app.components["BrokerClient"] ||
        this.app.components["BrokerClient"].mainState !== "ready"
      ) {
        socket.emit("broker_ko")
      }

      socket.on("join_room", async (roomId) => {
        const { allowed, userId, organizationId } = await checkSocketAccess(
          socket,
          roomId,
        )
        if (!allowed) return
        LogManager.logSocketEvent(socket, {
          sessionId: roomId,
          userId,
          action: SOCKET_EVENTS.JOIN,
          from: "session",
        })

        this.addSocketInRoom(roomId, socket)

        // Auto-join org room if user has org-level access (not public session guests)
        if (organizationId) {
          socket.join(organizationId)
        }
      })

      socket.on("leave_room", (roomId) => {
        LogManager.logSocketEvent(socket, {
          sessionId: roomId,
          action: SOCKET_EVENTS.LEAVE,
          from: "session",
        })
        this.removeSocketFromRoom(roomId, socket)
      })

      socket.on("watch_organization_session", async (orgaId) => {
        const { authorized } = await checkSocketOrganizationAccess(
          socket,
          orgaId,
        )
        if (authorized) {
          this.addSocketInOrga(orgaId, socket, "session")
          return
        }

        const publicSessionId = await validatePublicSessionToken(socket, orgaId)
        if (!publicSessionId) {
          debug(`[Session] User denied access to org ${orgaId}`)
          return
        }
        const publicRoom = `${PUBLIC_SESSION_ROOM_PREFIX}${publicSessionId}`
        socket.join(publicRoom)
        socket.publicSessionRoom = publicRoom
      })

      socket.on("unwatch_organization_session", (orgaId) => {
        this.removeSocketFromOrga(orgaId, socket)
        if (socket.publicSessionRoom) {
          socket.leave(socket.publicSessionRoom)
          delete socket.publicSessionRoom
        }
      })

      socket.on("watch_organization_media", async (orgaId) => {
        const { authorized } = await checkSocketOrganizationAccess(
          socket,
          orgaId,
        )
        if (!authorized) {
          debug(`[Media] User denied access to org ${orgaId}`)
          return
        }
        this.addSocketInMedia(orgaId, socket)
      })

      socket.on("unwatch_organization_media", (orgaId) => {
        this.removeSocketFromMedia(orgaId, socket)
      })

      socket.on("disconnect", (reason) => {
        LogManager.logSocketEvent(socket, {
          action: SOCKET_EVENTS.DISCONNECT,
          reason,
          from: "socket",
        })
        this.searchAndRemoveSocketFromRooms(socket)
      })

      // LLM job subscription handlers
      socket.on("llm:join", async (data) => {
        const { organizationId, conversationId } = data
        if (!organizationId) return

        // First, try normal authentication
        const { authorized } = await checkSocketOrganizationAccess(
          socket,
          organizationId,
        )

        if (!authorized) {
          // Check for public session token
          const publicToken =
            socket.handshake?.auth?.publicToken ||
            socket.handshake?.query?.publicToken
          if (publicToken) {
            // Validate token and check if organizationId matches
            const PublicToken = require(
              `${process.cwd()}/components/WebServer/config/passport/token/public_generator`,
            )
            try {
              // Decode without verification first to get the session ID
              const jwt = require("jsonwebtoken")
              const decoded = jwt.decode(publicToken)
              if (
                decoded?.data?.fromSession &&
                decoded?.data?.organizationId === organizationId
              ) {
                const validated = PublicToken.validateToken(
                  publicToken,
                  decoded.data.fromSession,
                )
                if (
                  validated &&
                  validated.data?.organizationId === organizationId
                ) {
                  debug(
                    `[LLM] Public session user joined room for org ${organizationId}`,
                  )
                  this.joinLlmRoom(socket, organizationId, conversationId)
                  return
                }
              }
            } catch (err) {
              debug(`[LLM] Invalid public token: ${err.message}`)
            }
          }

          debug(`[LLM] Unauthorized llm:join attempt for org ${organizationId}`)
          return
        }

        this.joinLlmRoom(socket, organizationId, conversationId)
      })

      socket.on("llm:leave", (data) => {
        const { organizationId, conversationId } = data
        if (!organizationId) return

        const orgRoom = `llm/${organizationId}`
        socket.leave(orgRoom)

        if (conversationId) {
          const convRoom = `llm/${organizationId}/${conversationId}`
          socket.leave(convRoom)
        }
      })
    })

    return this.init()
  }

  async setupRedisAdapter() {
    const redisHost = process.env.SOCKETIO_REDIS_HOST
    if (!redisHost) {
      debug("No SOCKETIO_REDIS_HOST configured, using in-memory adapter")
      return
    }

    const redisPort = process.env.SOCKETIO_REDIS_PORT || 6379
    const redisPassword = process.env.SOCKETIO_REDIS_PASSWORD

    const clientOpts = {
      socket: {
        host: redisHost,
        port: Number(redisPort),
        reconnectStrategy: false,
      },
    }
    if (redisPassword) clientOpts.password = redisPassword

    let pubClient, subClient
    try {
      pubClient = createClient(clientOpts)
      subClient = pubClient.duplicate()

      // Fallback to in-memory if Redis disconnects at runtime
      let connected = false
      let disconnected = false
      const fallbackToInMemory = (label, err) => {
        if (!connected || disconnected) return
        disconnected = true
        LogManager.logSystemEvent(
          `Redis ${label} connection lost (${err.message}), falling back to in-memory adapter: cross-replica socket.io delivery is now DISABLED on this replica until restart`,
          { level: "error" },
        )
        const { Adapter } = require("socket.io-adapter")
        this.io.adapter(Adapter)
        this.redisPubClient = null
        this.redisSubClient = null
        pubClient.disconnect().catch(() => {})
        subClient.disconnect().catch(() => {})
      }

      pubClient.on("error", (err) => fallbackToInMemory("pub", err))
      subClient.on("error", (err) => fallbackToInMemory("sub", err))

      await Promise.all([pubClient.connect(), subClient.connect()])
      connected = true

      this.redisPubClient = pubClient
      this.redisSubClient = subClient
      this.io.adapter(createAdapter(pubClient, subClient))
      debug(`Socket.IO Redis adapter connected at ${redisHost}:${redisPort}`)
    } catch (err) {
      if (pubClient) pubClient.disconnect().catch(() => {})
      if (subClient) subClient.disconnect().catch(() => {})
      LogManager.logSystemEvent(
        `Failed to connect to Redis at ${redisHost}:${redisPort} (${err.message}), falling back to in-memory adapter: SOCKETIO_REDIS_HOST is set but unreachable, cross-replica socket.io delivery is DISABLED on this replica`,
        { level: "error" },
      )
    }
  }

  async init() {
    await this.setupRedisAdapter()
    return super.init()
  }

  // Never join both rooms: broadcasts target both
  joinLlmRoom(socket, organizationId, conversationId) {
    let room = `llm/${organizationId}`
    if (conversationId) {
      room = `llm/${organizationId}/${conversationId}`
    }
    socket.join(room)
    debug(`Socket ${socket.id} joined LLM room ${room}`)
  }

  async addSocketInMedia(orgaId, socket) {
    socket.join(orgaId)
    if (Object.hasOwn(this.medias, orgaId)) {
      this.medias[orgaId].add(socket.id)
    } else {
      this.medias[orgaId] = new Set().add(socket.id)
    }

    // One watcher per org, stopped when the last socket leaves
    if (this.memoryMedias[orgaId] === undefined) {
      this.memoryMedias[orgaId] = watchConversation(
        this.io.local.to(orgaId),
        orgaId,
      )
      return
    }

    // Watcher already running: send the joining socket its initial list
    const listProcessingConversations =
      await model.conversations.listProcessingConversations(orgaId)
    if (listProcessingConversations?.length > 0) {
      socket.emit("conversation_processing", listProcessingConversations)
    }
  }

  removeSocketFromMedia(orgaId, socket) {
    socket.leave(orgaId)
    if (!Object.hasOwn(this.medias, orgaId)) {
      return
    }

    this.medias[orgaId].delete(socket.id)
    if (this.medias[orgaId].size == 0) {
      delete this.medias[orgaId]

      if (this.memoryMedias[orgaId] === undefined) return
      this.memoryMedias[orgaId].stop()
      delete this.memoryMedias[orgaId]
    }
  }

  async addSocketInOrga(orgaId, socket) {
    socket.join(orgaId)
    if (Object.hasOwn(this.orgas, orgaId)) {
      this.orgas[orgaId].add(socket.id)
    } else {
      this.orgas[orgaId] = new Set().add(socket.id)
      if (this.memorySessions[orgaId] === undefined) {
        try {
          const sessions = await axios.get(
            process.env.SESSION_API_ENDPOINT + `/sessions`,
          )
          sessions.sessions.forEach((session) => {
            if (this.memorySessions[session.id] === undefined) {
              this.memorySessions[session.id] = session.organizationId
            }
          })
        } catch (err) {}
      }
    }
  }

  removeSocketFromOrga(orgaId, socket) {
    socket.leave(orgaId)
    if (!Object.hasOwn(this.orgas, orgaId)) {
      return
    }

    this.orgas[orgaId].delete(socket.id)
    if (this.orgas[orgaId].size == 0) {
      delete this.orgas[orgaId]
    }
  }

  addSocketInRoom(roomId, socket) {
    socket.join(roomId)
    if (Object.hasOwn(this.rooms, roomId)) {
      this.rooms[roomId].add(socket.id)
    } else {
      this.rooms[roomId] = new Set().add(socket.id)
    }
    this.app.components["BrokerClient"].emit("join_room", roomId)
  }

  searchAndRemoveSocketFromRooms(socket) {
    for (const [roomId, socketIds] of Object.entries(this.rooms)) {
      if (socketIds.has(socket.id)) {
        this.removeSocketFromRoom(roomId, socket)
      }
    }

    for (const [orgaId, socketIds] of Object.entries(this.medias)) {
      if (socketIds.has(socket.id)) {
        this.removeSocketFromMedia(orgaId, socket)
      }
    }
  }

  removeSocketFromRoom(roomId, socket) {
    socket.leave(roomId)

    if (!Object.hasOwn(this.rooms, roomId)) {
      this.app.components["BrokerClient"].emit("leave_room", roomId)
      return
    }

    this.rooms[roomId].delete(socket.id)
    if (this.rooms[roomId].size == 0) {
      delete this.rooms[roomId]
      this.app.components["BrokerClient"].emit("leave_room", roomId)
    }
  }

  //broadcasts to connected sockets (MQTT-triggered, all instances receive the event)
  notify(roomId, action, message) {
    this.io.local.to(roomId).emit(action, message)
  }

  async notify_sessions(roomId, action, mqttSessions) {
    const sessions = stripStreamSecrets(mqttSessions)
    const differences = diffSessions(this.sessionsCache, sessions)
    const merged = await groupSessionsByOrg(differences, this.memorySessions)
    Object.keys(merged).forEach((orgaId) => {
      const payload = merged[orgaId]
      this.io.local.to(orgaId).emit(`orga_${orgaId}_${action}`, payload)

      // Public viewers are scoped to a single session room and must only
      // see updates about that one session.
      for (const session of payload.updated) {
        this.io.local
          .to(`${PUBLIC_SESSION_ROOM_PREFIX}${session.id}`)
          .emit(`orga_${orgaId}_${action}`, {
            added: [],
            removed: [],
            updated: [session],
          })
      }
    })
    this.sessionsCache = sessions
  }

  notify_conversation_action(action, orgaId, message) {
    this.io.to(orgaId).emit(`conversation_${action}`, message)
  }

  async notify_sessions_created(orgaId, session) {
    if (session.insertedId === undefined) {
      return
    }

    const conversation = await model.conversations.getById(session.insertedId, [
      "_id",
      "name",
      "organization",
      "jobs",
    ])
    this.io.to(orgaId).emit(`conversation_created`, conversation[0])
  }

  brokerOk(message = "Broker connection established") {
    this.io.local.emit("broker_ok")
    LogManager.logSystemEvent(message)
  }

  brokerKo(notify = false) {
    if (notify) {
      this.io.local.emit("broker_ko")
      LogManager.logSystemEvent("Broker connection lost")
    }
  }

  // Every folder event names its organization, so a client can route it
  // without relying on the room it came through
  notify_folder_action(action, orgaId, folder) {
    this.io
      .to(orgaId)
      .emit(`folder_${action}`, { ...folder, organizationId: orgaId })
  }

  notify_folders_refresh(orgaId) {
    this.io.to(orgaId).emit("folders_refresh", { organizationId: orgaId })
  }

  notify_session_cleared(orgaId, sessionId) {
    const event = `orga_${orgaId}_session_cleared`
    this.io.local.to(orgaId).emit(event, sessionId)
    this.io.local
      .to(`${PUBLIC_SESSION_ROOM_PREFIX}${sessionId}`)
      .emit(event, sessionId)
  }

  /**
   * Broadcast LLM job update to subscribed clients
   * @param {object} update - { organizationId, conversationId, jobId, status, progress, result, error }
   */
  notifyLlmJobUpdate(update) {
    const { organizationId, conversationId, jobId, status } = update
    if (!organizationId || !jobId) {
      debug(`Cannot broadcast LLM update: missing organizationId or jobId`)
      return
    }

    // Determine event name based on status
    let eventName = "llm:job:update"
    if (status === "completed" || status === "complete") {
      eventName = "llm:job:complete"
    } else if (status === "error" || status === "failed") {
      eventName = "llm:job:error"
    }

    // A socket is in exactly one of these rooms (see joinLlmRoom)
    const orgRoom = `llm/${organizationId}`
    let emitter = this.io.to(orgRoom)
    if (conversationId) {
      emitter = emitter.to(`llm/${organizationId}/${conversationId}`)
    }
    emitter.emit(eventName, update)
    debug(
      `Broadcasted ${eventName} for job ${jobId} (org ${organizationId}${conversationId ? `, conv ${conversationId}` : ""})`,
    )
  }
}

module.exports = (app) => new IoHandler(app)
