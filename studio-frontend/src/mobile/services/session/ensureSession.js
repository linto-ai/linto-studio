import store from "@/mobile/store.js"
import { isUnreachableResult } from "@/tools/request/isUnreachableResult.js"

// Loads the user and its organizations once, then restores the active
// workspace (mobileWorkspace/restore ensures its organization module).
// Returns false when the cookie is stale (the caller sends the user to login)
// or when the API did not answer: then the user stays signed in and apiStatus
// is told (the caller shows the "API unreachable" page).
export async function ensureSession() {
  const userLoaded = await loadUser()
  if (!userLoaded) {
    return false
  }
  await loadOrganizations()
  const hasOrganization =
    store.getters["organizations/getOrganizationLength"] > 0
  if (!hasOrganization) {
    return false
  }
  await store.dispatch("mobileWorkspace/restore")
  return true
}

async function loadUser() {
  if (store.state.user.isAuthenticated) {
    return true
  }
  const result = await store.dispatch("user/fetchUser")
  switch (true) {
    case result?.status === "success":
      return true
    case isUnreachableResult(result):
      store.dispatch("apiStatus/markUnreachable", result)
      return false
    default:
      await store.dispatch("auth/logout")
      return false
  }
}

async function loadOrganizations() {
  if (store.getters["organizations/getOrganizationLength"] > 0) {
    return
  }
  const result = await store.dispatch("organizations/fetchOrganizations")
  if (isUnreachableResult(result)) {
    store.dispatch("apiStatus/markUnreachable", result)
  }
}
