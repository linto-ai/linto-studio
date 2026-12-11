import {
  apiFetchFolders,
  apiCreateFolder,
  apiUpdateFolder,
  apiDeleteFolder,
  apiMoveConversationToFolder,
  apiUncategorizeConversations,
} from "@/api/studio-api/folder"
import {
  apiFetchRecentFolderIds,
  apiSaveRecentFolderIds,
} from "@/api/localStorage/recentFolders.js"
import { computeFolderTree } from "@/tools/folders/computeFolderTree.js"
import i18n from "@/i18n"

const MAX_RECENT_FOLDERS = 5

function notify(commit, type, message) {
  commit("system/addNotification", { message, type }, { root: true })
}

// Folders of one organization, at ["org", organizationId, "folders"]. The
// organization comes from the closure, never from the current organization.
export function createFoldersModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      folders: [],
      loading: false,
      pendingRefresh: false,
      error: null,
      // Destination folders recently chosen in the folder picker, newest first.
      recentFolderIds: [],
    }),
    mutations: {
      setFolders(state, folders) {
        state.folders = folders
      },
      addFolder(state, folder) {
        if (state.folders.some((f) => f._id === folder._id)) return
        state.folders = [...state.folders, folder]
      },
      updateFolder(state, folder) {
        state.folders = state.folders.map((f) =>
          f._id === folder._id
            ? {
                ...f,
                ...folder,
                conversationCount:
                  folder.conversationCount ?? f.conversationCount,
              }
            : f,
        )
      },
      removeFolder(state, folderId) {
        state.folders = state.folders.filter((f) => f._id !== folderId)
      },
      setLoading(state, loading) {
        state.loading = loading
      },
      setPendingRefresh(state, pending) {
        state.pendingRefresh = pending
      },
      setError(state, error) {
        state.error = error
      },
      setRecentFolderIds(state, folderIds) {
        state.recentFolderIds = folderIds
      },
    },
    getters: {
      getFolders(state) {
        return state.folders
      },
      getFolderById(state) {
        return function (folderId) {
          return state.folders.find((f) => f._id === folderId)
        }
      },
      getFolderTree(state) {
        return computeFolderTree(state.folders)
      },
      getLoading(state) {
        return state.loading
      },
      getRecentFolderIds(state) {
        return state.recentFolderIds
      },
    },
    actions: {
      async fetchRecentFolders({ commit, rootGetters }) {
        const folderIds = await apiFetchRecentFolderIds(
          organizationId,
          rootGetters["user/getUserId"],
        )
        commit("setRecentFolderIds", folderIds)
      },
      // The root (null) is always offered apart, so it is never remembered.
      // Folders gone from the list (deleted, no longer visible) are dropped.
      async rememberRecentFolder({ commit, state, rootGetters }, folderId) {
        if (!folderId) return
        const others = state.recentFolderIds.filter(
          (id) => id !== folderId && state.folders.some((f) => f._id === id),
        )
        const folderIds = [folderId, ...others].slice(0, MAX_RECENT_FOLDERS)
        commit("setRecentFolderIds", folderIds)
        await apiSaveRecentFolderIds(
          organizationId,
          rootGetters["user/getUserId"],
          folderIds,
        )
      },
      // A call during a fetch only queues one more fetch, run when it ends
      async fetchFolders({ commit, dispatch, state }) {
        if (state.loading) {
          commit("setPendingRefresh", true)
          return
        }
        commit("setLoading", true)
        commit("setPendingRefresh", false)
        try {
          const data = await apiFetchFolders(organizationId, {
            withConversationCount: true,
          })
          commit("setFolders", data)
          return data
        } catch (error) {
          console.error("Error fetching folders:", error)
          commit("setError", error)
          throw error
        } finally {
          commit("setLoading", false)
          if (state.pendingRefresh) {
            dispatch("fetchFolders").catch(() => {})
          }
        }
      },
      async createFolder({ commit }, folder) {
        commit("setLoading", true)
        try {
          const data = await apiCreateFolder(organizationId, folder)
          commit("addFolder", { ...data, conversationCount: 0 })
          notify(commit, "success", i18n.t("folders.create_success"))
          return data
        } catch (error) {
          console.error("Error creating folder:", error)
          commit("setError", error)
          notify(commit, "error", i18n.t("folders.create_error"))
          throw error
        } finally {
          commit("setLoading", false)
        }
      },
      async updateFolder({ commit }, { folderId, payload }) {
        commit("setLoading", true)
        try {
          const data = await apiUpdateFolder(organizationId, folderId, payload)
          commit("updateFolder", data)
          notify(commit, "success", i18n.t("folders.update_success"))
          return data
        } catch (error) {
          console.error("Error updating folder:", error)
          commit("setError", error)
          notify(commit, "error", i18n.t("folders.update_error"))
          throw error
        } finally {
          commit("setLoading", false)
        }
      },
      async deleteFolder({ commit }, folderId) {
        commit("setLoading", true)
        try {
          await apiDeleteFolder(organizationId, folderId)
          commit("removeFolder", folderId)
          notify(commit, "success", i18n.t("folders.delete_success"))
        } catch (error) {
          console.error("Error deleting folder:", error)
          commit("setError", error)
          notify(commit, "error", i18n.t("folders.delete_error"))
          throw error
        } finally {
          commit("setLoading", false)
        }
      },
      async updateFolderVisibility(
        { commit, dispatch },
        { folderId, visibility, members, force },
      ) {
        try {
          const payload = { visibility, members }
          if (force) payload.force = true
          await apiUpdateFolder(organizationId, folderId, payload)
          await dispatch("fetchFolders")
          notify(commit, "success", i18n.t("folders.visibility_update_success"))
          return true
        } catch (error) {
          console.error("Error updating folder visibility:", error)
          notify(commit, "error", i18n.t("folders.visibility_update_error"))
          return false
        }
      },
      async uncategorizeConversations({ commit }, { conversationIds }) {
        try {
          await apiUncategorizeConversations(organizationId, conversationIds)
          notify(commit, "success", i18n.t("folders.uncategorize_success"))
        } catch (error) {
          console.error("Error uncategorizing conversations:", error)
          notify(commit, "error", i18n.t("folders.uncategorize_error"))
          throw error
        }
      },
      async moveConversationsToFolder(
        { commit },
        { folderId, conversationIds },
      ) {
        try {
          for (const conversationId of conversationIds) {
            await apiMoveConversationToFolder(
              organizationId,
              folderId,
              conversationId,
            )
          }
          notify(commit, "success", i18n.t("folders.move_success"))
        } catch (error) {
          console.error("Error moving conversations:", error)
          notify(commit, "error", i18n.t("folders.move_error"))
          throw error
        }
      },
    },
  }
}
