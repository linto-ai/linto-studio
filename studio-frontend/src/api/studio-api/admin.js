import { sendRequest } from "../../tools/request/sendRequest"

import { API_ENDPOINTS } from "@/const/apiEndpoints.js"
import { sendMultipartFormData } from "@/tools/request/sendMultipartFormData"
import stripHiddenTranscriberProfileSecrets from "@/tools/stripHiddenTranscriberProfileSecrets.js"
import { withBackends } from "@/tools/transcriberProfileBackends.js"
import { withExternalTranslator } from "@/tools/transcriberProfileExternalTranslator.js"

const BASE_API = API_ENDPOINTS.api
const DEFAULT_PAGE_SIZE = 10

export async function apiGetActivityLogs(
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    sortField = "timestamp",
    sortOrder = -1,
    source,
    scope,
    activity,
    userId,
  } = {},
) {
  let res

  res = await sendRequest(
    `${BASE_API}/administration/activity`,
    {
      method: "get",
    },
    {
      page,
      size: pageSize,
      sortField,
      sortCriteria: sortOrder,
      source,
      scope,
      activity,
      "user.id": userId,
    },
  )

  return res?.data || { count: 0, list: [] }
}

// Maps each backoffice activity tab to its log source/scope/activity filters.
export const ACTIVITY_SCOPE_BY_TAB = {
  ressources: { source: "webserver", scope: "resource" },
  keys: { source: "webserver", scope: "tokens" },
  backoffice: { source: "webserver", scope: "platform" },
  // Billing tab: every SaaS product-life event regardless of origin
  // (webserver routes + system webhooks) -> filter on the activity type.
  billing: { activity: "saas" },
}

export async function apiGetBackofficeActivityLogs(page = 0, args) {
  return await apiGetActivityLogs(page, {
    ...args,
    ...ACTIVITY_SCOPE_BY_TAB.backoffice,
  })
}

export async function apiGetKeysActivityLogs(page = 0, args) {
  return await apiGetActivityLogs(page, {
    ...args,
    ...ACTIVITY_SCOPE_BY_TAB.keys,
  })
}

export async function apiGetHttpActivityLogs(page = 0, args) {
  return await apiGetActivityLogs(page, {
    ...args,
    ...ACTIVITY_SCOPE_BY_TAB.ressources,
  })
}

export async function apiGetSessionActivityLogs(page = 0, args) {
  return await apiGetActivityLogs(page, { ...args, source: "socketio" })
}

export async function apiGetSaasActivityLogs(page = 0, args) {
  return await apiGetActivityLogs(page, {
    ...args,
    ...ACTIVITY_SCOPE_BY_TAB.billing,
  })
}

export async function apiExportActivityLogs(
  format,
  { source, scope, activity, userId } = {},
) {
  const res = await sendRequest(
    `${BASE_API}/administration/activity/export`,
    { method: "get", responseType: "blob" },
    {
      format,
      source,
      scope,
      activity,
      "user.id": userId,
    },
  )

  return res?.data ?? null
}

export async function apiGetAllOrganizations(
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    sortField = "last_update",
    sortOrder = -1,
    hidePersonal = false,
    plan,
    state,
    mode,
  } = {},
  search,
) {
  let res
  if (!search) {
    res = await sendRequest(
      `${BASE_API}/administration/organizations`,
      {
        method: "get",
      },
      {
        page,
        size: pageSize,
        sortField,
        sortCriteria: sortOrder,
        hidePersonal,
        plan,
        state,
        mode,
      },
    )
  } else {
    res = await sendRequest(
      `${BASE_API}/administration/organizations`,
      {
        method: "get",
      },
      {
        page,
        size: pageSize,
        sortField,
        sortCriteria: sortOrder,
        name: search,
        plan,
        state,
        mode,
      },
    )
  }
  return res?.data || { count: 0, list: [] }
}

// Organizations matching a plan filter and a name search, null when unknown
export async function apiCountOrganizations(
  { plan, state, mode },
  search,
  signal,
) {
  const res = await sendRequest(
    `${BASE_API}/administration/organizations`,
    { method: "get", signal },
    { page: 0, size: 1, name: search || undefined, plan, state, mode },
  )
  return res?.data?.count ?? null
}

export async function apiGetAllUsers(
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    sortField = "last_update",
    sortOrder = -1,
    type = "user",
  } = {},
  search,
) {
  let res

  if (!search) {
    res = await sendRequest(
      `${BASE_API}/administration/users`,
      {
        method: "get",
      },
      { page, size: pageSize, sortField, sortCriteria: sortOrder, type },
    )
  } else {
    res = await sendRequest(
      `${BASE_API}/administration/users`,
      {
        method: "get",
      },
      {
        page,
        size: pageSize,
        sortField,
        sortCriteria: sortOrder,
        email: search,
        type,
      },
    )
  }

  return res?.data || { count: 0, list: [] }
}

export async function apiDeleteMultipleUsers(userIds) {
  const res = await sendRequest(
    `${BASE_API}/administration/users`,
    {
      method: "delete",
    },
    { userIds },
  )

  return res
}

export async function apiAdminUpdateUser(userId, data) {
  const res = await sendRequest(
    `${BASE_API}/administration/users/${userId}`,
    {
      method: "patch",
    },
    data,
  )

  return res
}

export async function apiAdminCreateUser(data) {
  const res = await sendMultipartFormData(
    `${BASE_API}/administration/users`,
    "post",
    data,
  )

  return res
}

export async function apiGetUserOrganizations(userId) {
  const res = await sendRequest(
    `${BASE_API}/administration/users/${userId}/organizations`,
    {
      method: "get",
    },
  )
  return res
}

export async function apiGetAllTokens(
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    sortField = "last_update",
    sortOrder = -1,
  } = {},
) {
  const res = await sendRequest(
    `${BASE_API}/administration/tokens`,
    {
      method: "get",
    },
    {
      page,
      size: pageSize,
      sortField,
      sortCriteria: sortOrder,
    },
  )

  if (res?.data) {
    return res.data
  }
  return { count: 0, list: [] }
}

export async function apiCreatePlatformToken({ name, role, expiration }) {
  const res = await sendRequest(
    `${BASE_API}/administration/tokens`,
    { method: "post" },
    { name, role, expires_in: expiration },
    null,
  )

  return res
}

export async function apiDeletePlatformToken(tokenId) {
  const res = await sendRequest(
    `${BASE_API}/administration/tokens/${tokenId}`,
    { method: "delete" },
  )
  return res
}

export async function apiGetDetailToken(tokenId) {
  const res = await sendRequest(
    `${BASE_API}/administration/tokens/${tokenId}`,
    { method: "get" },
  )
  return res
}

export async function apiRenewPlatformToken(tokenId, { expiration }) {
  const res = await sendRequest(
    `${BASE_API}/administration/tokens/${tokenId}`,
    { method: "put" },
    { expires_in: expiration },
    null,
  )

  return res
}

export async function apiAdminGetTranscriberProfiles(notif) {
  const getTranscriberProfiles = await sendRequest(
    `${BASE_API}/administration/transcriber_profiles`,
    { method: "get" },
    {},
    notif,
  )

  return getTranscriberProfiles?.data ?? []
}

export async function apiAdminGetTranscriberProfilesById(transcriberId, notif) {
  return await sendRequest(
    `${BASE_API}/administration/transcriber_profiles/${transcriberId}`,
    { method: "get" },
    {},
    notif,
  )
}

export async function apiAdminUpdateTranscriberProfile(
  transcriberId,
  data,
  notif,
) {
  const dataCopy = structuredClone(data)
  // Never send a "hidden" placeholder back: the Session-API would store it as
  // the new secret. Omitting the field keeps the stored one.
  dataCopy.config = withExternalTranslator(
    withBackends(stripHiddenTranscriberProfileSecrets(dataCopy.config)),
  )
  delete dataCopy.config.availableTranslations?.external

  return await sendRequest(
    `${BASE_API}/administration/transcriber_profiles/${transcriberId}`,
    { method: "put" },
    dataCopy,
    notif,
  )
}

export async function apiAdminCreateTranscriberProfile(data, notif) {
  const dataCopy = structuredClone(data)
  dataCopy.config = withExternalTranslator(withBackends(dataCopy.config))
  delete dataCopy.config.availableTranslations?.external
  return await sendRequest(
    `${BASE_API}/administration/transcriber_profiles`,
    { method: "post" },
    dataCopy,
    notif,
  )
}

export async function apiAdminDeleteTranscriberProfile(transcriberId, notif) {
  return await sendRequest(
    `${BASE_API}/administration/transcriber_profiles/${transcriberId}`,
    { method: "delete" },
    {},
    notif,
  )
}

export async function apiAdminCreateAmazonTranscriberProfile(
  data,
  files,
  notif,
) {
  const formData = new FormData()

  const config = {
    type: "amazon",
    name: data.config.name,
    description: data.config.description || "",
    languages: data.config.languages,
    region: data.config.region,
    availableTranslations: data.config.availableTranslations || [],
    passphrase: data.config.passphrase || "",
    credentials: data.config.credentials,
    trustAnchorArn: data.config.trustAnchorArn,
    profileArn: data.config.profileArn,
    roleArn: data.config.roleArn,
    externalTranslator: withExternalTranslator(data.config).externalTranslator,
    quickMeeting: data.quickMeeting,
  }

  delete config.availableTranslations?.external

  if (data.organizationId) {
    config.organizationId = data.organizationId
  }

  formData.append("config", JSON.stringify(config))

  if (files.certificate) {
    formData.append("certificate", files.certificate)
  }
  if (files.privateKey) {
    formData.append("privateKey", files.privateKey)
  }

  return sendMultipartFormData(
    `${BASE_API}/administration/transcriber_profiles`,
    "post",
    formData,
    notif,
  )
}

export async function apiGetAdminSessions(
  page = 0,
  {
    pageSize = DEFAULT_PAGE_SIZE,
    sortField = "scheduleOn",
    sortOrder = -1,
    searchName,
    statusList,
    organizationId,
    visibility,
  } = {},
) {
  const params = {
    offset: page * pageSize,
    limit: pageSize,
    sortField,
    sortCriteria: sortOrder,
  }

  if (searchName) params.searchName = searchName
  if (statusList) params.statusList = statusList
  if (organizationId) params.organizationId = organizationId
  if (visibility) params.visibility = visibility

  const res = await sendRequest(
    `${BASE_API}/administration/sessions`,
    { method: "get" },
    params,
  )

  if (res?.data) {
    return {
      list: res.data.sessions || [],
      count: res.data.totalItems || 0,
    }
  }
  return { list: [], count: 0 }
}

export async function apiAdminDeleteSession(sessionId) {
  const res = await sendRequest(
    `${BASE_API}/administration/sessions/${sessionId}?force=true`,
    { method: "delete" },
  )
  return res
}

export async function apiAdminUpdateAmazonTranscriberProfile(
  transcriberId,
  data,
  files,
  notif,
) {
  const formData = new FormData()

  const config = stripHiddenTranscriberProfileSecrets({
    type: "amazon",
    name: data.config.name,
    description: data.config.description || "",
    languages: data.config.languages,
    region: data.config.region,
    availableTranslations: data.config.availableTranslations || [],
    passphrase: data.config.passphrase || "",
    // Placeholder stripped by stripHiddenTranscriberProfileSecrets(): without
    // new certificate/privateKey files the Session-API keeps the stored ones.
    credentials: data.config.credentials,
    trustAnchorArn: data.config.trustAnchorArn,
    profileArn: data.config.profileArn,
    roleArn: data.config.roleArn,
    externalTranslator: withExternalTranslator(data.config).externalTranslator,
    quickMeeting: data.quickMeeting,
  })

  delete config.availableTranslations?.external

  if (data.organizationId) {
    config.organizationId = data.organizationId
  }

  formData.append("config", JSON.stringify(config))

  if (files && files.certificate) {
    formData.append("certificate", files.certificate)
  }
  if (files && files.privateKey) {
    formData.append("privateKey", files.privateKey)
  }

  return sendMultipartFormData(
    `${BASE_API}/administration/transcriber_profiles/${transcriberId}`,
    "put",
    formData,
    notif,
  )
}
