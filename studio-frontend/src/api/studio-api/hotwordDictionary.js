import { sendRequest } from "../../tools/request/sendRequest"
import { API_ENDPOINTS } from "@/const/apiEndpoints.js"

const BASE_API = API_ENDPOINTS.api

function dictionariesUrl(organizationId, dictionaryId) {
  const base = `${BASE_API}/organizations/${organizationId}/hotword-dictionaries`
  return dictionaryId ? `${base}/${dictionaryId}` : base
}

// null on a failure
export async function apiGetHotwordDictionaries(organizationId) {
  const requestRes = await sendRequest(
    dictionariesUrl(organizationId),
    { method: "get" },
    {},
  )
  return requestRes?.data ?? null
}

export async function apiCreateHotwordDictionary(organizationId, payload) {
  return await sendRequest(
    dictionariesUrl(organizationId),
    { method: "post" },
    payload,
  )
}

export async function apiUpdateHotwordDictionary(
  organizationId,
  dictionaryId,
  payload,
) {
  return await sendRequest(
    dictionariesUrl(organizationId, dictionaryId),
    { method: "patch" },
    payload,
  )
}

export async function apiDeleteHotwordDictionary(organizationId, dictionaryId) {
  return await sendRequest(
    dictionariesUrl(organizationId, dictionaryId),
    { method: "delete" },
    {},
  )
}

export async function apiAddHotwords(organizationId, dictionaryId, words) {
  return await sendRequest(
    `${dictionariesUrl(organizationId, dictionaryId)}/words`,
    { method: "post" },
    { words },
  )
}

export async function apiRemoveHotwords(organizationId, dictionaryId, words) {
  return await sendRequest(
    `${dictionariesUrl(organizationId, dictionaryId)}/words`,
    { method: "delete" },
    { words },
  )
}
