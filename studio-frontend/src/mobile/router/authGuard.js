import { ensureSession } from "@/mobile/services/session/ensureSession.js"
import store from "@/mobile/store.js"
import { canStartLive } from "@/mobile/tools/canStartLive.js"
import { canUploadMedia } from "@/mobile/tools/canUploadMedia.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { API_UNREACHABLE_ROUTE } from "@/const/apiUnreachableRoute.js"
import { buildApiUnreachableRoute } from "@/tools/buildApiUnreachableRoute.js"

// Single navigation guard of the mobile router: the API must answer (login
// included), public pages pass, private pages need a valid cookie and a
// loaded user + active workspace. Any failure ends on a page (login, API
// unreachable or not-found), never on a blank screen.
export async function authGuard(to, from, next) {
  try {
    return next(await resolveNavigation(to))
  } catch (error) {
    console.error("mobile router guard failed", error)
    return next({ name: "not-found" })
  }
}

// undefined lets the navigation through, a location redirects it.
async function resolveNavigation(to) {
  switch (true) {
    case to.name === API_UNREACHABLE_ROUTE:
      return undefined
    case !(await store.dispatch("apiStatus/check")):
      return buildApiUnreachableRoute(to)
    case Boolean(to.meta?.public):
      return undefined
    case !store.getters["auth/isLoggedIn"]:
      return loginRoute(to)
    default:
      return resolvePrivateNavigation(to)
  }
}

// A session that could not load because the API stopped answering keeps
// the user signed in (ensureSession reported it to apiStatus).
async function resolvePrivateNavigation(to) {
  const sessionReady = await ensureSession()
  switch (true) {
    case sessionReady:
      return hasOrganizationRights(to) ? undefined : { name: "home" }
    case store.state.apiStatus.reachable === false:
      return buildApiUnreachableRoute(to)
    default:
      return loginRoute(to)
  }
}

function loginRoute(to) {
  return { name: "login", query: { next: to.fullPath } }
}

// The home screen links these pages only when the active workspace and the
// user's role there allow them; a bookmark or the history must not bypass
// it.
function hasOrganizationRights(to) {
  const organizationId = computeRightsOrganizationId(to)
  const permissions = readOrganization(organizationId)?.permissions
  const role =
    store.getters["organizations/getRoleInOrganization"](organizationId)
  if (to.meta?.upload) {
    return canUploadMedia(permissions, role)
  }
  if (to.meta?.live) {
    const sessionsEnabled = store.getters["apiStatus/hasSession"]
    return sessionsEnabled && canStartLive(permissions, role)
  }
  return true
}

// The send page checks the organization it sends to when the user can still
// upload there; otherwise (rights lost, not a member) the page falls back on
// a sendable organization itself, so the workspace is checked
function computeRightsOrganizationId(to) {
  const recordingOrganizationId = to.query.organization
  const canSendTo =
    recordingOrganizationId &&
    store.getters["organizations/isInOrganization"](recordingOrganizationId) &&
    canUploadMedia(
      readOrganization(recordingOrganizationId)?.permissions,
      store.getters["organizations/getRoleInOrganization"](
        recordingOrganizationId,
      ),
    )
  return canSendTo
    ? recordingOrganizationId
    : store.getters["organizations/activeOrganizationId"]
}

// Its module's detail (freshest), else its entry of the user's list: an
// organization sent to may have no module yet
function readOrganization(organizationId) {
  return (
    createOrganizationStoreAccessor(store, organizationId).get(
      "organization",
      null,
    ) ?? store.getters["organizations/getOrganizationById"](organizationId)
  )
}
