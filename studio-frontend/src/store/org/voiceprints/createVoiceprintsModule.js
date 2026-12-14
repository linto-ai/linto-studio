import {
  apiGetVoiceprintCollections,
  apiCreateVoiceprintCollection,
  apiUpdateVoiceprintCollection,
  apiDeleteVoiceprintCollection,
} from "@/api/studio-api/voiceprintCollection"

// Speaker-identification voiceprint collections of one organization, at
// ["org", organizationId, "voiceprints"]. Shared by the settings UI and the
// media-creation service picker. Only the collection list lives here: the
// labels, samples and signatures of a collection stay in the components
// that show them.
export function createVoiceprintsModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      collections: [],
      loaded: false,
    }),
    getters: {
      collections(state) {
        return state.collections
      },
    },
    mutations: {
      setCollections(state, collections) {
        state.collections = Array.isArray(collections) ? collections : []
        state.loaded = true
      },
      updateOrCreateCollection(state, collection) {
        if (!collection?._id) return
        const index = state.collections.findIndex(
          (existing) => existing._id === collection._id,
        )
        if (index === -1) {
          state.collections.push(collection)
        } else {
          state.collections.splice(index, 1, collection)
        }
      },
      removeCollection(state, collectionId) {
        state.collections = state.collections.filter(
          (collection) => collection._id !== collectionId,
        )
      },
    },
    actions: {
      // Cached list once loaded. An empty list is fetched again: the API
      // answers [] on a failure too, which must not stick
      async load({ state, dispatch }) {
        if (state.loaded && state.collections.length > 0) {
          return state.collections
        }
        return dispatch("reload")
      },
      async reload({ commit, state }) {
        const collections = await apiGetVoiceprintCollections(organizationId)
        commit("setCollections", collections)
        return state.collections
      },
      // Rejects with the API message when the creation is refused
      async createCollection({ commit }, payload) {
        const collection = await apiCreateVoiceprintCollection(
          organizationId,
          payload,
        )
        commit("updateOrCreateCollection", collection)
        return collection
      },
      async updateCollection({ commit, state }, { collectionId, payload }) {
        const response = await apiUpdateVoiceprintCollection(
          organizationId,
          collectionId,
          payload,
        )
        if (response.status === "success") {
          const existing = state.collections.find(
            (collection) => collection._id === collectionId,
          )
          commit("updateOrCreateCollection", {
            ...existing,
            ...payload,
            _id: collectionId,
          })
        }
        return response
      },
      async deleteCollection({ commit }, collectionId) {
        const response = await apiDeleteVoiceprintCollection(
          organizationId,
          collectionId,
        )
        if (response.status === "success") {
          commit("removeCollection", collectionId)
        }
        return response
      },
    },
  }
}
