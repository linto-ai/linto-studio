import { sendRequest } from "../../tools/request/sendRequest"
import { API_ENDPOINTS } from "@/const/apiEndpoints.js"
import { QUICK_SESSION_VISIBILITIES } from "@/const/sessionVisibility.js"

// Session listings leave the quick sessions out, shared or not
const QUICK_SESSION_VISIBILITY_FILTER = QUICK_SESSION_VISIBILITIES.join(",")

const BASE_API = API_ENDPOINTS.api
const SESSION_PAGE_SIZE = 100
const DEFAULT_PAGE_SIZE = 10

async function fetchAllSessionPages(url, method, baseParams, notif) {
  const params = { ...baseParams, limit: SESSION_PAGE_SIZE, offset: 0 }
  const firstPage = await sendRequest(url, { method }, params, notif)
  const totalItems = firstPage?.data?.totalItems ?? 0
  const sessions = firstPage?.data?.sessions ?? []

  if (totalItems > SESSION_PAGE_SIZE) {
    const remaining = []
    for (
      let offset = SESSION_PAGE_SIZE;
      offset < totalItems;
      offset += SESSION_PAGE_SIZE
    ) {
      remaining.push(sendRequest(url, { method }, { ...params, offset }, notif))
    }
    const pages = await Promise.all(remaining)
    for (const page of pages) {
      sessions.push(...(page?.data?.sessions ?? []))
    }
  }

  return { sessions, totalItems }
}

// date = {sessionId, password, name}
export async function apiAddSessionData(organizationScope, data, notif) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data`,
    { method: "post" },
    data,
    notif,
  )

  return req
}

export async function apiRemoveSessionData(organizationScope, dataId) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data/${dataId}`,
    { method: "delete" },
    {},
  )

  return req
}

export async function apiRemovePasswordFromSessionData(
  organizationScope,
  dataId,
) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data/${dataId}/password`,
    { method: "delete" },
    {},
  )

  return req
}

export async function apiUpdateSessionData(
  organizationScope,
  dataId,
  data,
  notif,
) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data/${dataId}`,
    { method: "put" },
    data,
    notif,
  )

  return req
}

export async function apiGetSessionData(organizationScope, dataId, notif) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data/${aliasId}`,
    { method: "get" },
    {},
    notif,
  )
  return req
}

export async function apiGetSessionDataBySessionId(
  organizationScope,
  sessionId,
  notif,
) {
  const req = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/data`,
    { method: "get" },
    { sessionId: sessionId },
    notif,
  )
  return req?.data ?? []
}

export async function apiGetTranscriberProfilesByOrganization(
  organizationId,
  withoutGlobal = false,
  notif,
) {
  const getTranscriberProfiles = await sendRequest(
    `${BASE_API}/organizations/${organizationId}/transcriber_profiles`,
    { method: "get" },
    {
      organizationId: withoutGlobal ? organizationId : null,
    },
    notif,
  )

  return getTranscriberProfiles?.data ?? []
}

export async function apiGetSessionTemplates(organizationScope, notif) {
  const getSessionTemplates = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/templates`,
    { method: "get" },
    { limit: 1000 },
    notif,
  )

  return getSessionTemplates?.data ?? { sessionTemplates: [], totalItems: 0 }
}

export async function apiGetSessionTemplate(
  organizationScope,
  templateId,
  notif,
) {
  return await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/templates/${templateId}`,
    { method: "get" },
    {},
    notif,
  )
}

export async function apiCreateSessionTemplate(organizationScope, data, notif) {
  const createSessionTemplate = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/templates`,
    { method: "post" },
    data,
    notif,
  )

  return createSessionTemplate
}

export async function apiDeleteSessionTemplate(
  organizationScope,
  templateId,
  notif,
) {
  const deleteSessionTemplate = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/templates/${templateId}`,
    { method: "delete" },
    {},
    notif,
  )

  return deleteSessionTemplate
}

export async function apiCreateSession(organizationScope, data, notif) {
  const reqCreation = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions`,
    { method: "post" },
    data,
    notif,
  )

  if (reqCreation.status === "success") {
    if (data.password) {
      const reqPassword = await apiAddSessionData(organizationScope, {
        sessionId: reqCreation.data.id,
        password: data.password,
      })

      return {
        ...reqPassword,
        source: "password",
        data: { ...reqCreation.data },
      }
    }

    return { ...reqCreation, source: "sessionCreation" }
  }

  return { ...reqCreation, source: "sessionCreation" }
}

export async function apiUpdateSession(
  organizationScope,
  sessionId,
  data,
  notif,
) {
  const createSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}`,
    { method: "put" },
    data,
    notif,
  )

  return createSession
}

export async function apiPatchSession(
  organizationScope,
  sessionId,
  data,
  notif,
) {
  const createSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}`,
    { method: "patch" },
    data,
    notif,
  )

  return createSession
}

export async function apiSearchSessionByName(
  organizationScope,
  sessionName,
  notif,
) {
  const search = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions`,
    { method: "get" },
    {
      searchName: sessionName,
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
    },
    notif,
  )

  return search?.data?.sessions ?? []
}

export async function apiGetActiveSessions(organizationScope, notif) {
  const url = `${BASE_API}/organizations/${organizationScope}/sessions`
  const result = await fetchAllSessionPages(
    url,
    "get",
    {
      statusList: "active, ready",
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
    },
    notif,
  )

  return result
}

export async function apiGetSessionsPaginated(
  organizationScope,
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    excludeVisibility = QUICK_SESSION_VISIBILITY_FILTER,
  } = {},
) {
  const params = {
    organizationId: organizationScope,
    excludeVisibility,
    limit: pageSize,
    offset: page * pageSize,
  }

  const res = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions`,
    { method: "get" },
    params,
  )

  if (res?.data) {
    return {
      list: res.data.sessions || [],
      count: res.data.totalItems || 0,
      pageSize,
    }
  }
  return { list: [], count: 0, pageSize }
}

export async function apiCountActiveSessions(organizationScope, notif) {
  const getStartedSessions = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions`,
    { method: "get" },
    {
      limit: 1,
      statusList: "active",
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
    },
    notif,
  )

  return getStartedSessions?.data?.totalItems ?? 0
}

export async function apiGetFutureSessions(organizationScope, notif) {
  const url = `${BASE_API}/organizations/${organizationScope}/sessions`
  return await fetchAllSessionPages(
    url,
    "get",
    {
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
    },
    notif,
  )
}

export async function apiCountFutureSessions(organizationScope, notif) {
  const getStartedSessions = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions`,
    { method: "get" },
    {
      limit: 1,
      status: "ready",
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
    },
    notif,
  )

  return getStartedSessions?.data?.totalItems ?? 0
}

export async function apiGetSession(
  organizationScope,
  sessionId,
  params = {},
  notif,
) {
  const getSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}`,
    { method: "get" },
    params,
    notif,
  )

  return getSession
}

export async function apiGetSessionsBetweenDates(
  organizationScope,
  start_date,
  end_date,
  notif,
) {
  const url = `${BASE_API}/organizations/${organizationScope}/sessions`
  return await fetchAllSessionPages(
    url,
    "get",
    {
      organizationId: organizationScope,
      excludeVisibility: QUICK_SESSION_VISIBILITY_FILTER,
      "scheduleOn[before]": end_date,
      "scheduleOn[after]": start_date,
    },
    notif,
  )
}

export async function apiGetPublicSession(
  sessionId,
  password,
  params = {},
  notif,
) {
  const getSession = await sendRequest(
    `${BASE_API}/sessions/public/${sessionId}`,
    { method: "get" },
    { password, ...params },
    notif,
  )

  return getSession
}

export async function apiStartSession(organizationScope, sessionId, notif) {
  const startSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/start`,
    { method: "put" },
    {},
    notif,
  )

  return startSession
}

export async function apiStopSession(organizationScope, sessionId, notif) {
  const stopSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/stop`,
    { method: "put" },
    {},
    notif,
  )

  return stopSession
}

export async function apiPauseSession(organizationScope, sessionId, notif) {
  const pauseSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/pause`,
    { method: "put" },
    {},
    notif,
  )

  return pauseSession
}

export async function apiResumeSession(organizationScope, sessionId, notif) {
  const resumeSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/resume`,
    { method: "put" },
    {},
    notif,
  )

  return resumeSession
}

export async function apiClearSession(organizationScope, sessionId, notif) {
  const clearSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/clear`,
    { method: "put" },
    {},
    notif,
  )

  return clearSession
}

export async function apiDeleteSession(
  organizationScope,
  sessionId,
  { name } = {},
  notif = null,
) {
  let resRequest
  if (name) {
    resRequest = await sendRequest(
      `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}?name=${encodeURIComponent(name)}&force=true`,
      { method: "delete" },
      {},
      notif,
    )
  } else {
    resRequest = await sendRequest(
      `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}?force=true`,
      { method: "delete" },
      {},
      notif,
    )
  }

  return resRequest
}

export async function apiGetSessionChannelTurns(
  organizationScope,
  sessionId,
  channelId,
  { limit = 50, offset = 0 } = {},
) {
  return sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}/channels/${channelId}`,
    { method: "get" },
    { limit, offset },
  )
}

export async function apiGetPublicSessionChannelTurns(
  sessionId,
  channelId,
  { limit = 50, offset = 0 } = {},
) {
  return sendRequest(
    `${BASE_API}/sessions/public/${sessionId}/channels/${channelId}`,
    { method: "get" },
    { limit, offset },
  )
}

export async function apiGetSessionChannel(
  organizationScope,
  sessionId,
  channelIndex,
  notif,
) {
  const getSessionChannel = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/sessions/${sessionId}`,
    { method: "get" },
    { channel_index: channelIndex },
    notif,
  )

  return getSessionChannel
}

export async function apiGetPublicSessionChannel(
  sessionId,
  transcriberId,
  password,
  notif,
) {
  const getSessionChannel = await sendRequest(
    `${BASE_API}/sessions/public/${sessionId}`,
    { method: "get" },
    { transcriber_id: transcriberId, password },
    notif,
  )

  return getSessionChannel
}

export async function apiGetQuickSessionByOrganization(
  organizationScope,
  notif,
) {
  const getSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/quickMeeting/`,
    { method: "get" },
    {},
    notif,
  )

  if (getSession.status === "error") {
    return null
  }

  if (!getSession?.data?.sessions) {
    return null
  }

  if (getSession.data.sessions.length === 0) {
    return null
  }

  return getSession.data.sessions[0]
}

export async function apiGetQuickSession(notif) {
  const result = await apiGetQuickSessionResult(notif)
  return result.session ?? null
}

// Tells a failed request ({ status: "error" }) apart from a user without
// quick session ({ status: "success", session: null }).
export async function apiGetQuickSessionResult(notif) {
  const getSession = await sendRequest(
    `${BASE_API}/users/self/quickMeeting/`,
    { method: "get" },
    {},
    notif,
  )

  if (getSession.status === "error") {
    return { status: "error" }
  }

  return {
    status: "success",
    session: getSession?.data?.sessions?.[0] ?? null,
  }
}

export async function apiCreateQuickSession(organizationScope, data, notif) {
  const createSession = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/quickMeeting/`,
    { method: "post" },
    data,
    notif,
  )

  return createSession
}

export async function apiDeleteQuickSession(
  organizationScope,
  sessionId,
  { name, trash = false, force } = {},
  notif,
) {
  const query = new URLSearchParams({
    trash: trash ? "true" : "false",
    force: force ? "true" : "false",
  })
  if (name) query.set("name", name)

  return await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/quickMeeting/${sessionId}?${query}`,
    { method: "delete" },
    {},
    notif,
  )
}

// visibility: "user-public" shares the quick session, "user" stops sharing it
export async function apiUpdateQuickSessionVisibility(
  organizationScope,
  sessionId,
  visibility,
) {
  return await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/quickMeeting/${sessionId}`,
    { method: "patch" },
    { visibility },
  )
}

export async function apiStartBot(organizationScope, payload, notif) {
  const startBot = await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/bots`,
    { method: "post" },
    payload,
    notif,
  )

  return startBot
}

export async function getBotForChannelId(organizationScope, channelId, notif) {
  return await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/bots`,
    { method: "get" },
    { channelId: channelId },
    notif,
  )
}

export async function apiStopBot(organizationScope, botId, notif) {
  return await sendRequest(
    `${BASE_API}/organizations/${organizationScope}/bots/${botId}`,
    { method: "delete" },
    {},
    notif,
  )
}
