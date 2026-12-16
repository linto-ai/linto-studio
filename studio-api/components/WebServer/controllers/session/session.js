const debug = require("debug")(
  `linto:components:WebServer:controllers:session:session`,
)
const logger = require(`${process.cwd()}/lib/logger/logger`)

const { SessionError, SessionForbidden, SessionConflict } = require(
  `${process.cwd()}/components/WebServer/error/exception/session`,
)
const { Unauthorized, UnauthorizedProxy } = require(
  `${process.cwd()}/components/WebServer/error/exception/auth`,
)
const SECURITY_LEVELS = require(
  `${process.cwd()}/lib/dao/conversation/securityLevels`,
)

const { authFailLimiter } = require(
  `${process.cwd()}/components/WebServer/config/express/rateLimiters`,
)

const PublicToken = require(
  `${process.cwd()}/components/WebServer/config/passport/token/public_generator`,
)

const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const VISIBILITIES = require(`${process.cwd()}/lib/dao/session/visibilities`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const axios = require(`${process.cwd()}/lib/utility/axios`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const crypto = require("crypto")

const { requireParam } = require(`${process.cwd()}/lib/utility/requireParam`)
const { annotateLocutorDefined } = require(
  `${process.cwd()}/lib/utility/annotateLocutorDefined`,
)

function verifyPublicSessionPassword(storedHash, inputPassword) {
  const inputKey = crypto.pbkdf2Sync(
    inputPassword,
    process.env.SESSION_PSW_SALT,
    100000,
    64,
    "sha512",
  )
  return crypto.timingSafeEqual(Buffer.from(storedHash, "hex"), inputKey)
}

function ensurePasswordIfNeeded(sessionData, req) {
  if (sessionData.password && req.payload.fromPublic === true) {
    requireParam(
      req.query.password,
      Unauthorized,
      "Password is required for this alias",
    )
    if (
      !verifyPublicSessionPassword(sessionData.password, req.query.password)
    ) {
      throw new Unauthorized("Invalid password")
    }
  }
}

async function afterProxyAccess(jsonString, req) {
  try {
    const session = JSON.parse(jsonString)
    if (session.organizationId === req.params.organizationId) return jsonString
    throw new Unauthorized()
  } catch (err) {
    throw err
  }
}

function quickMeetingName(userId) {
  return "@" + userId
}

// The visibility filter is what makes the lookup trustworthy: only the
// quickMeeting routes write a quick meeting visibility, a name can be chosen
// by anyone creating a session.
const QUICK_MEETING_VISIBILITY_FILTER = VISIBILITIES.QUICK_MEETING.join(",")

async function forceQueryParams(req, next) {
  try {
    if (req.body && Object.keys(req.body).length !== 0) {
      req.body.name = quickMeetingName(req.payload.data.userId)
      req.body.visibility = VISIBILITIES.USER
      req.query.organizationId = req.params.organizationId || ""

      if (req.body.channel && req.body.channels.length === 1)
        throw new SessionError("Channel is required")
    } else {
      req.query.searchName = quickMeetingName(req.payload.data.userId)
      req.query.visibility = QUICK_MEETING_VISIBILITY_FILTER
      req.query.organizationId = req.params.organizationId || ""
    }

    next()
  } catch (err) {
    next(err)
  }
}

const QUICK_MEETING_LIVE_STATUSES = ["ready", "active", "paused", "on_schedule"]

async function createQuickMeeting(req, next) {
  const name = quickMeetingName(req.payload.data.userId)
  const url =
    `${process.env.SESSION_API_ENDPOINT}/sessions` +
    `?visibility=${QUICK_MEETING_VISIBILITY_FILTER}` +
    `&statusList=${QUICK_MEETING_LIVE_STATUSES.join(",")}` +
    `&searchName=${encodeURIComponent(name)}&limit=1`

  try {
    const result = await axios.get(url)
    if (result?.totalItems > 0) {
      return next(new SessionConflict("A quick meeting is already running"))
    }
  } catch (err) {
    // Best-effort guard: a failed lookup must not block a legitimate creation.
    logger.warn(`Quick meeting duplicate check failed: ${err.message}`)
  }

  return forceQueryParams(req, next)
}

function isOwnQuickMeeting(session, userId) {
  return (
    VISIBILITIES.isQuickMeeting(session?.visibility) && session.owner === userId
  )
}

// The owner shares their own quick meeting ("user-public"), or stops sharing
// it ("user"): the visibility is the only field this route changes.
async function restrictQuickMeetingVisibilityUpdate(req, next) {
  try {
    const visibility = req.body?.visibility
    if (!VISIBILITIES.isQuickMeeting(visibility)) {
      throw new SessionError(
        `visibility must be one of: ${QUICK_MEETING_VISIBILITY_FILTER}`,
      )
    }

    const session = await axios.get(
      `${process.env.SESSION_API_ENDPOINT}/sessions/${req.params.id}?withCaptions=false`,
    )
    if (
      !isOwnQuickMeeting(session, req.payload.data.userId) ||
      session.organizationId !== req.params.organizationId
    ) {
      throw new SessionForbidden("Only its owner can share a quick meeting")
    }

    req.body = { visibility }
    next()
  } catch (err) {
    next(err)
  }
}

// Sessions-mode routes never write a quick meeting visibility: only the
// quickMeeting routes do, so that it stays a trustworthy marker.
async function refuseQuickMeetingVisibility(req, next) {
  if (VISIBILITIES.isQuickMeeting(req.body?.visibility)) {
    return next(
      new SessionForbidden(
        "A quick meeting visibility is set by the quick meeting routes only",
      ),
    )
  }
  next()
}

// Sessions-mode management routes: the session belongs to the route's
// organization, and a quick meeting is managed by its owner only, whatever
// their role (a meeting manager who got its id from its public link cannot
// stop, edit or delete it).
async function checkManagedSession(req, next) {
  try {
    const session = await axios.get(
      `${process.env.SESSION_API_ENDPOINT}/sessions/${req.params.id}?withCaptions=false`,
    )
    if (session?.organizationId !== req.params.organizationId) {
      throw new Unauthorized()
    }
    if (
      VISIBILITIES.isQuickMeeting(session.visibility) &&
      session.owner !== req.payload.data.userId
    ) {
      throw new SessionForbidden("A quick meeting is managed by its owner only")
    }
    next()
  } catch (err) {
    next(err)
  }
}

// Proxy after-result of the member reads: a quick meeting is read by its
// owner only. Anyone else follows a shared one through its public link.
async function hideOthersQuickMeeting(jsonString, req) {
  const session = JSON.parse(jsonString)
  if (
    VISIBILITIES.isQuickMeeting(session?.visibility) &&
    session.owner !== req.payload.data.userId
  ) {
    throw new UnauthorizedProxy()
  }
  return jsonString
}

async function forwardSessionAliasPublic(req, next, res) {
  req.payload = {
    ...req.payload,
    fromPublic: true,
  }
  forwardSessionAlias(req, next, res)
}

async function forwardSessionAlias(req, next, res) {
  try {
    const uuidV4Pattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    // User is accessing a session by its ID
    if (uuidV4Pattern.test(req.params.id)) {
      const existingSession = await model.sessionData.getBySessionId(
        req.params.id,
      )

      if (existingSession.length === 0) {
        next()
      } else {
        ensurePasswordIfNeeded(existingSession[0], req)
        next()
      }
    } else if (req.params.id) {
      const existingSession = await model.sessionData.getByName(req.params.id)

      if (existingSession.length > 0) {
        req.url = req.url.replace(req.params.id, existingSession[0].sessionId)
        req.params.id = existingSession[0].sessionId
        ensurePasswordIfNeeded(existingSession[0], req)
      }

      next()
    }
  } catch (err) {
    authFailLimiter(req, res, () => {
      next(err)
    })
  }
}

function belongsToOrganizationOrShared(profile, organizationId) {
  return (
    profile.organizationId === organizationId || profile.organizationId === null
  )
}

async function checkTranscriberProfileAccess(jsonString, req) {
  try {
    const transcribers = JSON.parse(jsonString)
    const filtered = transcribers.filter((transcriber) =>
      belongsToOrganizationOrShared(transcriber, req.params.organizationId),
    )
    return JSON.stringify(filtered)
  } catch (err) {
    return jsonString
  }
}

async function generatPublicToken(jsonString, req) {
  try {
    if (!req?.payload?.data?.userId) {
      let session = JSON.parse(jsonString)

      // Include organizationId in token for WebSocket access validation
      const token = PublicToken.generateTokens(
        session.id,
        session.organizationId,
      )
      session.publicSessionToken = token
      return JSON.stringify(session)
    }
    return jsonString
  } catch (err) {
    logger.warn("Failed to generate public session token:", err)
  }
  return jsonString
}

// Listings never show the quick meetings of others, whatever the role, and
// below meeting manager the private sessions of others either.
async function filterPrivateSessions(jsonString, req) {
  try {
    const body = JSON.parse(jsonString)
    const sessions = body.sessions
    if (!Array.isArray(sessions)) return jsonString

    const userId = req.payload.data.userId
    const seesPrivateSessions = ROLES.hasRoleAccess(
      req.userRole,
      ROLES.MEETING_MANAGER,
    )
    body.sessions = sessions.filter(
      (session) =>
        session.owner === userId ||
        (!VISIBILITIES.isQuickMeeting(session.visibility) &&
          (seesPrivateSessions || session.visibility !== VISIBILITIES.PRIVATE)),
    )
    body.totalItems = body.totalItems - (sessions.length - body.sessions.length)
    return JSON.stringify(body)
  } catch (err) {
    debug("Error filtering private sessions:", err)
    return jsonString
  }
}

// Stream URLs embed the privateId, the only secret guarding ingestion
async function hideStreamEndpoints(jsonString, req) {
  if (ROLES.hasRoleAccess(req.userRole, ROLES.MEETING_MANAGER))
    return jsonString

  const userId = req.payload.data.userId
  const body = JSON.parse(jsonString)
  const strip = (channels) =>
    channels?.forEach((channel) => delete channel.streamEndpoints)

  if (Array.isArray(body.sessions)) {
    body.sessions
      .filter((session) => session.owner !== userId)
      .forEach((session) => strip(session.channels))
  } else if (Array.isArray(body.channels)) {
    if (body.owner !== userId) strip(body.channels)
  } else {
    delete body.streamEndpoints
  }
  return JSON.stringify(body)
}

async function checkChannelsSecurityLevel(req, next) {
  try {
    const channels = req.body?.channels
    if (!Array.isArray(channels) || channels.length === 0) return next()

    const organization = await model.organizations.getById(
      req.params.organizationId,
    )
    if (organization.length !== 1) throw new Unauthorized()

    const orgSecurityLevel = SECURITY_LEVELS.getValueOrDefault(
      organization[0].securityLevel,
    )
    if (orgSecurityLevel === SECURITY_LEVELS.PUBLIC) return next()

    const profiles = await axios.get(
      process.env.SESSION_API_ENDPOINT + `/transcriber_profiles`,
    )
    const levelByProfileId = new Map(
      (Array.isArray(profiles) ? profiles : [])
        .filter((profile) =>
          belongsToOrganizationOrShared(profile, req.params.organizationId),
        )
        .map((profile) => [String(profile.id), profile.meta?.securityLevel]),
    )

    for (const channel of channels) {
      const profileId = channel.transcriberProfileId
      if (profileId === undefined || profileId === null) continue
      if (
        !SECURITY_LEVELS.isAllowed(
          levelByProfileId.get(String(profileId)),
          orgSecurityLevel,
        )
      ) {
        throw new SessionForbidden(
          "A selected transcriber profile security level is below the organization minimum",
          { code: "transcriber_profile_security_level" },
        )
      }
    }

    next()
  } catch (err) {
    next(err)
  }
}

// meta.membersRight is stored on the session and applied to the conversation on stop
async function checkSessionMembersRight(req, next) {
  try {
    const meta = req.body?.meta
    if (!meta || meta.membersRight === undefined || meta.membersRight === null)
      return next()

    const membersRight = parseInt(meta.membersRight, 10)
    if (Number.isNaN(membersRight) || !RIGHTS.validRight(membersRight))
      throw new SessionError("Invalid membersRight value")

    meta.membersRight = membersRight
    next()
  } catch (err) {
    next(err)
  }
}

// Run several executeBeforeResult handlers in sequence
function chainBeforeResult(...handlers) {
  return (req, next, res) => {
    const runFrom = (index) => (err) => {
      if (err || index === handlers.length) return next(err)
      handlers[index](req, runFrom(index + 1), res)
    }
    runFrom(0)()
  }
}

function checkResourceMatchingOrganization(resource) {
  return async (req, next) => {
    try {
      const data = await axios.get(
        `${process.env.SESSION_API_ENDPOINT}/${resource}/${req.params.id}`,
      )
      if (data?.organizationId === req.params.organizationId) return next()
      throw new Unauthorized()
    } catch (err) {
      next(err)
    }
  }
}

const checkSessionMatchingOrganization =
  checkResourceMatchingOrganization("sessions")
const checkTemplateMatchingOrganization =
  checkResourceMatchingOrganization("templates")

function cleanPublicSessionContent(jsonString) {
  try {
    let session = JSON.parse(jsonString)
    if (VISIBILITIES.isPublicLink(session.visibility)) {
      session.channels.forEach((channel) => {
        if (channel.streamEndpoints) {
          delete channel.streamEndpoints
        }
      })

      return JSON.stringify(session)
    }
  } catch (error) {
    logger.warn("error on cleaning session")
    throw error
  }

  throw new UnauthorizedProxy()
}

function cleanPublicChannelContent(jsonString) {
  let channel = JSON.parse(jsonString)
  if (VISIBILITIES.isPublicLink(channel.visibility)) {
    delete channel.streamEndpoints
    return JSON.stringify(channel)
  }

  throw new UnauthorizedProxy()
}

// translatedCaptions is an array on a session, and an object of arrays keyed
// by segmentId on a paginated channel: flatten both into captions.
function computeTranslatedCaptionsList(translatedCaptions) {
  if (Array.isArray(translatedCaptions)) return translatedCaptions
  if (translatedCaptions && typeof translatedCaptions === "object")
    return Object.values(translatedCaptions).flat()
  return []
}

// Flag every caption of a channel with locutorDefined. Returns how many
// captions carry a locutor.
function annotateChannelCaptions(channel) {
  const captions = [
    ...(Array.isArray(channel?.closedCaptions) ? channel.closedCaptions : []),
    ...computeTranslatedCaptionsList(channel?.translatedCaptions),
  ]
  let annotated = 0
  for (const caption of captions) {
    annotateLocutorDefined(caption)
    if (caption?.locutorDefined !== undefined) annotated++
  }
  return annotated
}

// Proxy after-result for a session or a single channel payload: tell the live
// page which locutors are generated placeholders, the same way the websocket
// messages do, so a reload mid-session shows the same speakers.
async function annotateSessionCaptions(jsonString) {
  let body
  try {
    body = JSON.parse(jsonString)
  } catch (err) {
    return jsonString
  }
  const channels = Array.isArray(body?.channels) ? body.channels : [body]
  let annotated = 0
  for (const channel of channels) annotated += annotateChannelCaptions(channel)
  return annotated > 0 ? JSON.stringify(body) : jsonString
}

// Proxy after-result for a session payload: every viewer of the session gets
// its organization's notice (disclaimer, data protection). An empty string
// when there is none, so a client merging sessions drops a removed notice.
// Best effort: a failed lookup never fails the session.
async function attachOrganizationNotice(jsonString) {
  try {
    const session = JSON.parse(jsonString)
    if (!session?.organizationId) return jsonString

    const notice = await model.organizations.getSessionNotice(
      session.organizationId,
    )
    if (notice === null) return jsonString

    session.organizationNotice = notice
    return JSON.stringify(session)
  } catch (err) {
    logger.warn("Failed to attach the organization notice to a session:", err)
    return jsonString
  }
}

module.exports = {
  forceQueryParams,
  createQuickMeeting,
  restrictQuickMeetingVisibilityUpdate,
  refuseQuickMeetingVisibility,
  checkManagedSession,
  hideOthersQuickMeeting,
  forwardSessionAlias,
  forwardSessionAliasPublic,
  checkTranscriberProfileAccess,
  afterProxyAccess,
  generatPublicToken,
  filterPrivateSessions,
  hideStreamEndpoints,
  checkSessionMatchingOrganization,
  checkTemplateMatchingOrganization,
  checkChannelsSecurityLevel,
  checkSessionMembersRight,
  chainBeforeResult,
  cleanPublicSessionContent,
  cleanPublicChannelContent,
  annotateSessionCaptions,
  attachOrganizationNotice,
}
