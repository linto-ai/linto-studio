import { apiGetOrganizationById } from "@/api/studio-api/organisation"
import { computeOrganizationStoreType } from "@/tools/store/computeOrganizationStoreType.js"

// Members of one organization, at ["org", organizationId, "members"].
// The human members come with the organization's detail (parent module).
// All users, API keys included, are loaded apart: an API key can own a
// media, but member listings and invitation pickers never show one.
export function createMembersModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      allUsers: [],
      // Marked stale on every navigation (organizations/ensureOrganization):
      // members or API keys added meanwhile show up at the next load, the
      // cached list staying on screen until then
      allUsersStale: true,
      // Last request sent: an older response landing late is dropped
      allUsersRequest: 0,
    }),
    getters: {
      // Human members, from the organization's detail
      users(state, getters, rootState, rootGetters) {
        const organization =
          rootGetters[
            computeOrganizationStoreType(organizationId, "organization")
          ]
        return organization?.users ?? []
      },
      // Members and API keys: use it to resolve a media owner
      allUsers(state) {
        return state.allUsers
      },
    },
    mutations: {
      setAllUsers(state, users) {
        state.allUsers = users
        state.allUsersStale = false
      },
      markAllUsersStale(state) {
        state.allUsersStale = true
      },
      startAllUsersRequest(state) {
        state.allUsersRequest += 1
      },
    },
    actions: {
      // Cached list unless marked stale since it was loaded
      async loadAllUsers({ state, dispatch }) {
        if (!state.allUsersStale) return state.allUsers
        return dispatch("reloadAllUsers")
      },
      // Always refetches. A failure keeps the cached list (and the stale
      // mark, so the next load retries).
      async reloadAllUsers({ commit, state }) {
        commit("startAllUsersRequest")
        const request = state.allUsersRequest
        const includeApiKeys = { includeM2m: true }
        const organization = await apiGetOrganizationById(
          organizationId,
          null,
          includeApiKeys,
        )
        if (organization && request === state.allUsersRequest) {
          commit("setAllUsers", organization.users ?? [])
        }
        return state.allUsers
      },
    },
  }
}
