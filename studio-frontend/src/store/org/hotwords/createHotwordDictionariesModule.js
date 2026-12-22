import { pickWords } from "@/tools/hotwords/pickWords.js"
import {
  apiAddHotwords,
  apiCreateHotwordDictionary,
  apiDeleteHotwordDictionary,
  apiGetHotwordDictionaries,
  apiRemoveHotwords,
  apiUpdateHotwordDictionary,
} from "@/api/studio-api/hotwordDictionary"

function withWordsAdded(dictionary, words) {
  return { ...dictionary, words: [...new Set([...dictionary.words, ...words])] }
}

function withWordsRemoved(dictionary, words) {
  return {
    ...dictionary,
    words: dictionary.words.filter((word) => !words.includes(word)),
  }
}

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
        state.dictionaries = dictionaries
        state.loaded = true
      },
      // The newest first, as the API lists them
      addDictionary(state, dictionary) {
        // Already there when the list was loaded meanwhile
        const others = state.dictionaries.filter(
          ({ _id }) => _id !== dictionary._id,
        )
        state.dictionaries = [dictionary, ...others]
      },
      changeDictionary(state, { id, change }) {
        state.dictionaries = state.dictionaries.map((dictionary) =>
          dictionary._id === id ? change(dictionary) : dictionary,
        )
      },
      // One favorite at most: a new one takes the place of the previous one
      setFavorite(state, { id, favorite }) {
        state.dictionaries = state.dictionaries.map((dictionary) => {
          if (dictionary._id === id) return { ...dictionary, favorite }
          return favorite ? { ...dictionary, favorite: false } : dictionary
        })
      },
      removeDictionary(state, id) {
        state.dictionaries = state.dictionaries.filter(({ _id }) => _id !== id)
      },
    },
    actions: {
      // Cached list once loaded
      async load({ state, dispatch }) {
        if (state.loaded) return state.dictionaries
        return dispatch("reload")
      },
      async reload({ commit, state }) {
        const dictionaries = await apiGetHotwordDictionaries(organizationId)
        if (!dictionaries) throw new Error("hotword dictionaries not loaded")
        commit("setDictionaries", dictionaries)
        return state.dictionaries
      },
      // Each write answers the request result, for the caller to tell a failure.
      // Only what was asked changes here, not the whole dictionary answered:
      // two answers may land in the other order.
      async create({ commit }, name) {
        const res = await apiCreateHotwordDictionary(organizationId, { name })
        if (res.status === "success") commit("addDictionary", res.data)
        return res
      },
      async rename({ commit }, { id, name }) {
        const res = await apiUpdateHotwordDictionary(organizationId, id, {
          name,
        })
        if (res.status === "success") {
          commit("changeDictionary", {
            id,
            change: (dictionary) => ({ ...dictionary, name: res.data.name }),
          })
        }
        return res
      },
      // The server unmarks the previous favorite by itself
      async setFavorite({ commit }, { id, favorite }) {
        const res = await apiUpdateHotwordDictionary(organizationId, id, {
          favorite,
        })
        if (res.status === "success") commit("setFavorite", { id, favorite })
        return res
      },
      async remove({ commit }, id) {
        const res = await apiDeleteHotwordDictionary(organizationId, id)
        if (res.status === "success") commit("removeDictionary", id)
        return res
      },
      async addWords({ commit }, { id, words }) {
        const res = await apiAddHotwords(organizationId, id, words)
        if (res.status === "success") {
          // As the server spells them: it keeps a word it already had
          const addedWords = pickWords(res.data.words, words)
          commit("changeDictionary", {
            id,
            change: (dictionary) => withWordsAdded(dictionary, addedWords),
          })
        }
        return res
      },
      async removeWords({ commit }, { id, words }) {
        const res = await apiRemoveHotwords(organizationId, id, words)
        if (res.status === "success") {
          commit("changeDictionary", {
            id,
            change: (dictionary) => withWordsRemoved(dictionary, words),
          })
        }
        return res
      },
    },
  }
}
