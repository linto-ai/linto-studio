import { API_ENDPOINTS } from "@/const/apiEndpoints.js"
import {
  readWorkspaceOrganizationId,
  saveWorkspaceOrganizationId,
  forgetWorkspaceOrganizationId,
  forgetInstanceWorkspaces,
} from "@/api/localStorage/mobileWorkspace.js"
import { pickDefaultOrganization } from "@/tools/organizations/pickDefaultOrganization.js"

// Vuex module `mobileWorkspace`: sole writer, on mobile, of the active
// organization (organizations/activeOrganizationId), the "active workspace"
// (mobile routes carry no organization). Remembered on the phone per
// instance and per user. Several tabs (web PWA) each keep
// their own workspace while open; the last one chosen wins at the next load.
// Never writes the classic app's organizationScope cookie.

// Fixed for the page's life: changing instance reloads the app
const INSTANCE = API_ENDPOINTS.root

const state = () => ({
  // Last organization asked for: a slower earlier choice must not win
  requestedOrganizationId: null,
})

const getters = {
  // The detail of its module (freshest), else its entry of the list
  activeOrganization(state, getters, rootState, rootGetters) {
    const organizationId = rootGetters["organizations/activeOrganizationId"]
    return (
      rootState.org?.[organizationId]?.organization ??
      rootGetters["organizations/getOrganizationById"](organizationId) ??
      null
    )
  },
  activeRole(state, getters, rootState, rootGetters) {
    return rootGetters["organizations/getRoleInOrganization"](
      rootGetters["organizations/activeOrganizationId"],
    )
  },
}

const mutations = {
  setRequestedOrganizationId(state, organizationId) {
    state.requestedOrganizationId = organizationId
  },
}

const actions = {
  // Once the user and their organizations are loaded: keeps the workspace
  // while the user is still a member, else resolves it (remembered one,
  // favorite, personal space, first). Resolves to its id.
  async restore({ dispatch, rootGetters }) {
    const activeId = rootGetters["organizations/activeOrganizationId"]
    if (activeId && rootGetters["organizations/isInOrganization"](activeId)) {
      return activeId
    }
    const userId = rootGetters["user/getUserId"]
    const organizationId = pickDefaultOrganization(
      rootGetters["organizations/getOrganizationsAsArray"],
      {
        userId,
        rememberedId: readWorkspaceOrganizationId(INSTANCE, userId),
        favoriteId: rootGetters["user/getFavoriteOrganizationId"],
      },
    )
    await dispatch("select", organizationId)
    return organizationId
  },
  // The organization's module is ensured first: the pages switching to it
  // find it registered.
  async select({ state, commit, dispatch, rootGetters }, organizationId) {
    if (!organizationId) return
    commit("setRequestedOrganizationId", organizationId)
    await dispatch("organizations/ensureOrganization", organizationId, {
      root: true,
    })
    if (state.requestedOrganizationId !== organizationId) return
    commit("organizations/setActiveOrganizationId", organizationId, {
      root: true,
    })
    saveWorkspaceOrganizationId(
      INSTANCE,
      rootGetters["user/getUserId"],
      organizationId,
    )
  },
  // Before logging out: the next sign-in starts from the default again
  forgetUser({ commit, rootGetters }) {
    const userId = rootGetters["user/getUserId"]
    if (userId) forgetWorkspaceOrganizationId(INSTANCE, userId)
    commit("setRequestedOrganizationId", null)
    commit("organizations/setActiveOrganizationId", null, { root: true })
  },
  // Before leaving the instance, like its recordings queue
  forgetInstance({ commit }) {
    forgetInstanceWorkspaces(INSTANCE)
    commit("setRequestedOrganizationId", null)
    commit("organizations/setActiveOrganizationId", null, { root: true })
  },
}

export default { namespaced: true, state, getters, mutations, actions }
