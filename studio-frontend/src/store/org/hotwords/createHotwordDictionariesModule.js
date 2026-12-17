import { apiGetHotwordDictionaries } from "@/api/studio-api/hotwordDictionary"

// Hotword dictionaries of one organization, at
// ["org", organizationId, "hotwords"]. Shared by the settings UI and the
// media-creation picker. Loaded by the screens reading them, which only
// uploaders reach.
export function createHotwordDictionariesModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      dictionaries: [],
      loaded: false,
    }),
    getters: {
      dictionaries(state) {
        return state.dictionaries
      },
    },
    mutations: {
      setDictionaries(state, dictionaries) {
        state.dictionaries = Array.isArray(dictionaries) ? dictionaries : []
        state.loaded = true
      },
    },
    actions: {
      // Cached list once loaded. An empty list is fetched again: the API
      // answers [] on a failure too, which must not stick
      async load({ state, dispatch }) {
        if (state.loaded && state.dictionaries.length > 0) {
          return state.dictionaries
        }
        return dispatch("reload")
      },
      async reload({ commit, state }) {
        const dictionaries = await apiGetHotwordDictionaries(organizationId)
        commit("setDictionaries", dictionaries)
        return state.dictionaries
      },
    },
  }
}
