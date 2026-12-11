import {
  apiGetSharedCategoriesTree,
  apiGetfavoritesCategoriesTree,
} from "@/api/studio-api/tag"
import {
  apiAddTagToConversation,
  apiDeleteTagFromConversation,
} from "@/api/studio-api/conversation"
import i18n from "@/i18n"

// Tags spanning organizations: those of the favorites and shared medias.
// An organization's own tags live in its module (org/<id>/tags).
export default {
  namespaced: true,
  state: {
    sharedTags: [],
    favoritesTags: [],
    // One flag per list: a fetch of one never skips the other
    sharedTagsLoading: false,
    favoritesTagsLoading: false,
  },
  mutations: {
    setSharedTags(state, tags) {
      state.sharedTags = tags
    },
    setFavoritesTags(state, tags) {
      state.favoritesTags = tags
    },
    setSharedTagsLoading(state, loading) {
      state.sharedTagsLoading = loading
    },
    setFavoritesTagsLoading(state, loading) {
      state.favoritesTagsLoading = loading
    },
  },
  getters: {
    getSharedTags: (state) => state.sharedTags,
    getFavoritesTags: (state) => state.favoritesTags,
    getCrossOrganizationTagById: (state) => (id) => {
      return (
        state.sharedTags.find((tag) => tag._id === id) ||
        state.favoritesTags.find((tag) => tag._id === id)
      )
    },
  },
  actions: {
    async fetchSharedTags({ commit, state }) {
      // A fetch in flight brings the same list
      if (state.sharedTagsLoading) return

      commit("setSharedTagsLoading", true)
      try {
        const data = await apiGetSharedCategoriesTree()
        commit(
          "setSharedTags",
          data.flatMap((organization) => organization.tags),
        )
      } catch (error) {
        console.error("Error fetching shared tags:", error)
        throw error
      } finally {
        commit("setSharedTagsLoading", false)
      }
    },
    async fetchFavoritesTags({ commit, state }) {
      // A fetch in flight brings the same list
      if (state.favoritesTagsLoading) return

      commit("setFavoritesTagsLoading", true)
      try {
        const data = await apiGetfavoritesCategoriesTree()
        commit(
          "setFavoritesTags",
          data.flatMap((organization) => organization.tags),
        )
      } catch (error) {
        console.error("Error fetching favorites tags:", error)
        throw error
      } finally {
        commit("setFavoritesTagsLoading", false)
      }
    },
    // mediaListNamespace: the list showing the media, patched on success
    // (org/<id>/media/done, favorites/conversations...)
    async addTagToMedia(
      { commit, rootGetters },
      { mediaListNamespace, mediaId, tagId },
    ) {
      try {
        const media = rootGetters[`${mediaListNamespace}/getMediaById`](mediaId)

        if (media.tags.includes(tagId)) {
          throw new Error("Tag already in media")
        }

        const data = await apiAddTagToConversation(mediaId, tagId)

        if (data.status == "error") {
          throw new Error(data.message)
        }

        commit(
          `${mediaListNamespace}/updateMedia`,
          { media: { ...media, tags: [...media.tags, tagId] }, mediaId },
          { root: true },
        )
      } catch (error) {
        console.error("error", error)
        notifyError(commit, i18n.t("manage_tags.error_adding_tag_to_media"))
      }
    },
    async removeTagFromMedia(
      { commit, rootGetters },
      { mediaListNamespace, mediaId, tagId },
    ) {
      try {
        await apiDeleteTagFromConversation(mediaId, tagId)
        const media = rootGetters[`${mediaListNamespace}/getMediaById`](mediaId)
        commit(
          `${mediaListNamespace}/updateMedia`,
          {
            media: { ...media, tags: media.tags.filter((t) => t !== tagId) },
            mediaId,
          },
          { root: true },
        )
      } catch (error) {
        console.error("error", error)
        notifyError(commit, i18n.t("manage_tags.error_removing_tag_from_media"))
      }
    },
  },
}

function notifyError(commit, message) {
  commit("system/addNotification", { message, type: "error" }, { root: true })
}
