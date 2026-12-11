import { API_ENDPOINTS } from "@/const/apiEndpoints.js"
import {
  readWorkspaceOrganizationId,
  saveWorkspaceOrganizationId,
  forgetWorkspaceOrganizationId,
  forgetInstanceWorkspaces,
} from "@/api/localStorage/mobileWorkspace.js"
import { pickDefaultOrganization } from "@/mobile/tools/pickDefaultOrganization.js"

// Vuex module `mobileWorkspace`: the organization the mobile app shows, its
// "active workspace" (mobile routes carry no organization). Remembered on
// the phone per instance and per user. Several tabs (web PWA) each keep
// their own workspace while open; the last one chosen wins at the next load.
// Never writes the classic app's organizationScope cookie.

// Fixed for the page's life: changing instance reloads the app
const INSTANCE = API_ENDPOINTS.root

const state = () => ({
  activeOrganizationId: null,
  // Last organization asked for: a slower earlier choice must not win
  requestedOrganizationId: null,
})

const getters = {
  activeOrganizationId(state) {
    return state.activeOrganizationId
  },
  // The detail of its module (freshest), else its entry of the list
  activeOrganization(state, getters, rootState, rootGetters) {
    const organizationId = state.activeOrganizationId
    return (
      rootState.org?.[organizationId]?.organization ??
      rootGetters["organizations/getOrganizationById"](organizationId) ??
      null
    )
  },
  activeRole(state, getters, rootState, rootGetters) {
    return rootGetters["organizations/getRoleInOrganization"](
      state.activeOrganizationId,
    )
  },
}

const mutations = {
  setRequestedOrganizationId(state, organizationId) {
    state.requestedOrganizationId = organizationId
  },
  setActiveOrganizationId(state, organizationId) {
    state.activeOrganizationId = organizationId
  },
}

const actions = {
  // Once the user and their organizations are loaded: keeps the workspace
  // while the user is still a member, else resolves it (remembered one,
  // favorite, personal space, first). Resolves to its id.
  async restore({ state, dispatch, rootGetters }) {
    const activeId = state.activeOrganizationId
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
    commit("setActiveOrganizationId", organizationId)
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
    commit("setActiveOrganizationId", null)
  },
  // Before leaving the instance, like its recordings queue
  forgetInstance({ commit }) {
    forgetInstanceWorkspaces(INSTANCE)
    commit("setRequestedOrganizationId", null)
    commit("setActiveOrganizationId", null)
  },
}

export default { namespaced: true, state, getters, mutations, actions }
