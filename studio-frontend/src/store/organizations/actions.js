import {
  apiGetUserOrganizations,
  apiDeleteOrganisation,
} from "@/api/studio-api/organisation"
import store from "@/store/index.js"
import { createOrganizationModule } from "@/store/org/createOrganizationModule"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor"
import { computeOrganizationModulePath } from "@/tools/store/computeOrganizationModulePath"
import { setImpersonatedOrgId } from "@/tools/backoffice/setImpersonatedOrgId.js"
import { clearImpersonatedOrgId } from "@/tools/backoffice/clearImpersonatedOrgId.js"

// One in-flight detail load per organization: the guard, a background
// refresh and the mobile app may ask for the same organization at once
const organizationLoads = new Map()

// Last organization ensured, only to tell an organization change (voiceprint
// reload) from a navigation inside the same organization. Not a current
// organization: nothing else reads it.
let lastEnsuredOrganizationId = null

// Store module of an organization, every sub-module included (media lists,
// folders...). Registered once and in one call, never unregistered: each
// registration rebuilds every getter.
function registerOrganizationModule(organizationId) {
  const modulePath = computeOrganizationModulePath(organizationId)
  if (!store.hasModule(modulePath)) {
    store.registerModule(modulePath, createOrganizationModule(organizationId))
  }
}

// Resolves to whether the detail was loaded, never rejects
function loadOrganizationOnce(organizationId) {
  if (!organizationLoads.has(organizationId)) {
    const load = createOrganizationStoreAccessor(store, organizationId)
      .dispatch("load")
      .catch((error) => {
        console.error(`Organization ${organizationId} load failed`, error)
        return false
      })
      .finally(() => organizationLoads.delete(organizationId))
    organizationLoads.set(organizationId, load)
  }
  return organizationLoads.get(organizationId)
}

const actions = {
  async fetchOrganizations({ commit }) {
    const getOrganizations = await apiGetUserOrganizations()
    if (getOrganizations.status === "success") {
      commit("setOrganizationsFromList", getOrganizations.data)
    }
    return getOrganizations
  },
  // Makes an organization's store ready for its pages: registers its
  // modules and loads its detail. Awaited by the router guard; on a revisit
  // it resolves at once with the cached detail and refreshes it in the
  // background. Resolves to whether the detail is available.
  async ensureOrganization({ dispatch, rootGetters }, organizationId) {
    if (!organizationId) return false
    const organizationStore = createOrganizationStoreAccessor(
      store,
      organizationId,
    )
    const isFirstEnsure = !organizationStore.isRegistered()
    registerOrganizationModule(organizationId)
    // Members or API keys added since the last navigation show up at the
    // next load of the list, the cached one staying shown meanwhile
    organizationStore.commit("members/markAllUsersStale")
    // Voiceprint collections are reference data read by the settings and
    // the media-creation service picker: reloaded when entering an
    // organization, the cached list staying shown meanwhile (collections may
    // have been added from another tab). Fire-and-forget; skipped when
    // speaker identification is disabled.
    const isOrganizationChange =
      isFirstEnsure || lastEnsuredOrganizationId !== organizationId
    lastEnsuredOrganizationId = organizationId
    if (
      isOrganizationChange &&
      rootGetters["apiStatus/hasSpeakerIdentification"]
    ) {
      organizationStore
        .dispatch("voiceprints/reload")
        .catch((error) =>
          console.error("Voiceprint collections load failed", error),
        )
    }
    if (!organizationStore.isReady()) {
      return loadOrganizationOnce(organizationId)
    }
    // Fire-and-forget: never rejects
    dispatch("refreshOrganization", organizationId)
    return true
  },
  // Reloads an organization's detail (deduplicated with a load in flight)
  refreshOrganization(context, organizationId) {
    return loadOrganizationOnce(organizationId)
  },
  async createOrganization({ commit }, payload) {},
  async deleteOrganization({ commit }, id) {
    let req = await apiDeleteOrganisation(id)
    if (req.status === "success") {
      commit("deleteOrganization", id)
    }
    return req
  },
  startImpersonation({ commit }, organizationId) {
    setImpersonatedOrgId(organizationId)
    commit("setImpersonatedOrganizationId", organizationId)
  },
  // Only ends the impersonation: the router picks the next active
  // organization and commits it at the end of its guard
  stopImpersonation({ commit }) {
    clearImpersonatedOrgId()
    commit("setImpersonatedOrganizationId", null)
  },
}

export default actions
