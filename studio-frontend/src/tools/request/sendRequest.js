import axios from "axios"
import { bus } from "@/tools/eventBus.js"
import store from "@/store/index.js"
import { getImpersonatedOrgId } from "../backoffice/getImpersonatedOrgId.js"
import { readErrorPayload } from "@/tools/request/readErrorPayload.js"

// Refusals shown inline by their forms (SaasRefusalMessage) instead of the
// global upgrade wizard: the file quota (media upload) and the live credit
// (microphone and visio), which packs refill rather than plans.
const INLINE_REFUSAL_CAPABILITIES = ["import.minutes", "live.minutes"]

export async function sendRequest(
  url,
  params = "get",
  data = {},
  notif = null,
  headers,
  withoutToken = false,
) {
  const location = document?.nextRoute?.path || window.location.pathname
  const isBackOfficePage = location.startsWith("/backoffice")

  const defaultQueryParams = {}
  if (isBackOfficePage) {
    defaultQueryParams["userScope"] = "backoffice"
  } else if (getImpersonatedOrgId()) {
    defaultQueryParams["userScope"] = "backoffice-readonly"
  }

  const userToken = store.getters["auth/token"]
  try {
    let req = null
    if (params.method === "get") {
      if (withoutToken) {
        req = await axios.get(url, {
          ...params,
          params: {
            ...defaultQueryParams,
            ...data,
            t: Date.now(),
          },
        })
      } else {
        req = await axios.get(url, {
          ...params,
          params: {
            ...defaultQueryParams,
            ...data,
            //t: Date.now(),
          },
          headers: {
            ...headers,
            Authorization: withoutToken ? null : `Bearer ${userToken}`,
          },
        })
      }
    } else {
      req = await axios(url, {
        ...params,
        data,
        params: {
          ...defaultQueryParams,
        },
        headers: {
          ...headers,
          Authorization: withoutToken ? null : `Bearer ${userToken}`,
        },
      })
    }

    if (req.status >= 200 && req.status < 300) {
      let msg = req.data?.message || req.data?.msg
      if (notif) {
        bus.$emit("app_notif", {
          status: "success",
          message: notif.message || msg,
          timeout: notif.timeout,
          redirect: notif.redirect,
        })
      }
      return { status: "success", data: req.data }
    } else {
      throw req
    }
  } catch (error) {
    if (error.code === "ERR_CANCELED") return
    const payload = await readErrorPayload(error?.response?.data)
    let errMsg = payload?.message || error.code || error.message
    // SaaS gating: surface the upgrade flow globally (filtered services / quota
    // exhausted / feature locked) regardless of the caller, except for the
    // capabilities whose forms show the refusal themselves (SaasRefusalMessage)
    // and the backoffice, where the plan is never the viewer's to buy.
    const saasCode = error?.response?.data?.code
    if (
      (saasCode === "SAAS_QUOTA_EXCEEDED" ||
        saasCode === "SAAS_FEATURE_LOCKED") &&
      !INLINE_REFUSAL_CAPABILITIES.includes(error.response.data.capability) &&
      !isBackOfficePage
    ) {
      // On the organization of the page that sent it. Read from the route the
      // router records on `document` (as for the backoffice check above):
      // importing the router here would close a cycle (router → store → api
      // → sendRequest) and pull the desktop router into the mobile bundle.
      // The page shown (set once a navigation is confirmed), not a navigation
      // still in flight or aborted
      const organizationId =
        document?.currentRoute?.params?.organizationId ??
        store.getters["organizations/getDefaultOrganizationId"]
      store.dispatch("billing/openUpgradeModal", {
        organizationId,
        reason: payload,
      })
    }
    if (notif) {
      bus.$emit("app_notif", {
        status: "error",
        message: errMsg,
        timeout: null,
        redirect: false,
      })
    }
    return { status: "error", error, message: errMsg }
  }
}

export function throwIfError(requestRes) {
  if (requestRes.status === "error") {
    const error = new Error(requestRes.message)
    error.status = requestRes.error?.response?.status
    throw error
  }
  return requestRes
}
