import {
  apiGetGenericConversationsList,
  apiGetGenericConversationsCount,
  apiDeleteMultipleConversation,
  apiRestoreConversations,
  apiGetConversationById,
} from "@/api/studio-api/conversation"
import i18n from "@/i18n"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import USER_RIGHTS from "@/const/userRights"
import Vue from "vue"
import { bus } from "@/tools/eventBus.js"

function applyMediaUpdate(state, mediaId, media, patch) {
  const newValueFor = (idx, list) =>
    patch ? { ...list[idx], ...media } : media

  const idx = state.medias.findIndex((m) => m._id === mediaId)
  if (idx !== -1) Vue.set(state.medias, idx, newValueFor(idx, state.medias))

  const selectedIdx = state.selectedMedias.findIndex((m) => m._id === mediaId)
  if (selectedIdx !== -1) {
    Vue.set(
      state.selectedMedias,
      selectedIdx,
      newValueFor(selectedIdx, state.selectedMedias),
    )
  }
}

export default function createMediaModule(scope, status = "done") {
  return {
    namespaced: true,

    state: () => ({
      medias: [],
      selectedMedias: [],
      autoselectMedias: false,
      searchQuery: "",
      selectedTagIds: [],
      sidebarFilterTagIds: [],
      pagination: { page: 0, hasMore: true },
      count: 0,
      // Whole organization, no filter (sidebar badge); `count` follows the
      // loaded list and its filters.
      statusCount: 0,
      countDone: 0,
      countProcessing: 0,
      countError: 0,
      filterStatus: status, // done, processing, error
      sortField: "last_update",
      sortOrder: -1, // -1 = desc, 1 = asc
    }),

    getters: {
      all: (s) => s.medias,
      selected: (s) => s.selectedMedias,
      autoselectMedias: (s) => s.autoselectMedias,
      search: (s) => s.searchQuery,
      hasMore: (s) => s.pagination.hasMore,
      selectedTagIds: (s) => s.selectedTagIds,
      count: (s) => s.count,
      statusCount: (s) => s.statusCount,
      countDone: (s) => s.countDone,
      countProcessing: (s) => s.countProcessing,
      countError: (s) => s.countError,
      getMediaById: (s) => (mediaId) => {
        return s.medias.find((m) => m._id === mediaId)
      },
      getSelfMediaRight(state, getters, rootState, rootGetters) {
        return (id) => {
          if (rootGetters["organizations/isImpersonatingCurrentOrganization"]) {
            return USER_RIGHTS.READ
          }

          const conv = getters.getMediaById(id)
          if (!conv) {
            return 0
          }

          const owner = conv.owner
          const selfId = rootGetters["user/getUserId"]

          if (!selfId) {
            console.warn("GetMediaRight, userId is undefined")
            return 0
          }

          if (owner == selfId) {
            return 31
          }

          const customRights = conv?.organization?.customRights
          if (customRights) {
            const selfCustomRights = customRights.find(
              (r) => r.userId === selfId,
            )
            if (selfCustomRights) {
              return selfCustomRights.right
            }
          }

          const orgaRole =
            rootGetters["organizations/getUserRoleInOrganization"]
          if (orgaRole >= ORGANIZATION_ROLES.SESSION_OPERATOR) {
            return 31
          }

          return conv?.organization?.membersRight || 0
        }
      },
      getFilterStatus: (s) => s.filterStatus,
      getSortField: (s) => s.sortField,
      getSortOrder: (s) => s.sortOrder,
    },

    mutations: {
      setAutoselectMedias(state, autoselectMedias) {
        state.autoselectMedias = autoselectMedias
      },
      setMedias(state, medias) {
        state.medias = medias
      },
      appendMedias(state, medias) {
        state.medias = [...state.medias, ...medias]
      },
      prependMedias(state, medias) {
        state.medias = [...medias, ...state.medias]
      },
      setSearchQuery(state, query) {
        state.searchQuery = query
      },
      setSelectedMedias(state, medias) {
        state.selectedMedias = medias
      },
      toggleSelectedMedia(state, media) {
        if (state.selectedMedias.find((m) => m._id === media._id)) {
          state.selectedMedias = state.selectedMedias.filter(
            (m) => m._id !== media._id,
          )
        } else {
          state.selectedMedias.push(media)
        }
      },
      removeSelectedMedia(state, media) {
        state.selectedMedias = state.selectedMedias.filter(
          (m) => m._id !== media._id,
        )
      },
      clearSelectedMedias(state) {
        state.selectedMedias = []
        state.autoselectMedias = false
      },
      setPagination(state, { page, hasMore }) {
        state.pagination = { page, hasMore }
      },
      updateMedia(state, { mediaId, media, patch = false }) {
        applyMediaUpdate(state, mediaId, media, patch)
      },
      updateMedias(state, { mediaIds, media, patch = false }) {
        mediaIds.forEach((mediaId) =>
          applyMediaUpdate(state, mediaId, media, patch),
        )
      },
      deleteMedias(state, mediaIds) {
        state.medias = state.medias.filter((m) => !mediaIds.includes(m._id))
        bus.$emit("medias/delete", mediaIds)
      },
      setSelectedTagIds(state, ids) {
        state.selectedTagIds = ids
      },
      toggleSelectedTagId(state, id) {
        if (state.selectedTagIds.includes(id)) {
          state.selectedTagIds = state.selectedTagIds.filter((t) => t !== id)
        } else {
          state.selectedTagIds = [...state.selectedTagIds, id]
        }
      },
      clearSelectedTagIds(state) {
        state.selectedTagIds = []
      },
      toggleSidebarFilterTagId(state, id) {
        if (state.sidebarFilterTagIds.includes(id)) {
          state.sidebarFilterTagIds = state.sidebarFilterTagIds.filter(
            (t) => t !== id,
          )
        } else {
          state.sidebarFilterTagIds = [...state.sidebarFilterTagIds, id]
        }
      },
      clearSidebarFilterTagIds(state) {
        state.sidebarFilterTagIds = []
      },
      setCount(state, count) {
        state.count = count
      },
      setStatusCount(state, count) {
        state.statusCount = count
      },
      setCountDone(state, count) {
        state.countDone = count
      },
      setCountProcessing(state, count) {
        state.countProcessing = count
      },
      setCountError(state, count) {
        state.countError = count
      },
      setSortField(state, field) {
        state.sortField = field
      },
      setSortOrder(state, order) {
        state.sortOrder = order
      },
      setFilterStatus(state, value) {
        console.warn("filterStatus is readOnly")
      },
    },

    actions: {
      async load(
        { state, commit, dispatch, getters },
        { page = 0, append = false, folderId, signal } = {},
      ) {
        try {
          const data = await apiGetGenericConversationsList(
            scope,
            {
              page,
              text: getters.search,
              title: getters.search,
              tags: [...getters.selectedTagIds, ...state.sidebarFilterTagIds],
              status: getters.getFilterStatus,
              sortField: getters.getSortField,
              sortOrder: getters.getSortOrder,
              folderId,
            },
            null,
            signal,
          )

          if (!data) return false // aborted

          if (append) commit("appendMedias", data.list)
          else {
            commit("clearSelectedMedias")
            commit("setMedias", data.list)
          }

          commit("setCount", data.count)

          commit("setPagination", { page, hasMore: data.hasMore })

          if (getters["autoselectMedias"]) {
            commit("setSelectedMedias", getters["all"])
          }
          return true
        } catch (error) {
          console.error(error)
          dispatch(
            "system/addNotification",
            {
              type: "error",
              message: i18n.t("media_explorer.error_fetching"),
            },
            { root: true },
          )
          return false
        }
      },
      async loadStatusCount({ commit, getters }) {
        const count = await apiGetGenericConversationsCount(scope, {
          status: getters.getFilterStatus,
        })
        commit("setStatusCount", count)
      },
      increaseCount({ commit, getters }) {
        commit("setCount", getters.count + 1)
      },
      setCount({ commit, getters }, count) {
        commit("setCount", count)
      },
      decreaseCount({ commit, getters }) {
        commit("setCount", getters.count - 1)
      },
      async loadNextPage({ state, dispatch }, { folderId } = {}) {
        const nextPage = state.pagination.page + 1
        return dispatch("load", { page: nextPage, append: true, folderId })
      },
      setSearchQuery({ commit }, query) {
        commit("setSearchQuery", query)
      },
      setSort({ commit }, { field, order }) {
        commit("setSortField", field)
        commit("setSortOrder", order)
      },
      toggleMediaSelection({ commit }, media) {
        commit("toggleSelectedMedia", media)
      },
      updateMedia({ commit }, { mediaId, media, patch = false }) {
        commit("updateMedia", { mediaId, media, patch })
      },
      updateMedias({ commit }, { mediaIds, media, patch = false }) {
        commit("updateMedias", { mediaIds, media, patch })
      },
      async deleteMedias(
        { commit, rootGetters, dispatch },
        { ids, callApi = true } = {},
      ) {
        // todo api
        let res
        if (callApi) {
          res = await apiDeleteMultipleConversation(
            rootGetters["organizations/getCurrentOrganizationScope"],
            ids,
          )
        }
        if (!callApi || (res && res.status === "success")) {
          commit("deleteMedias", ids)
          commit("clearSelectedMedias")
        } else {
          dispatch(
            "system/addNotification",
            {
              type: "error",
              message: i18n.t("media_explorer.error_deleting"),
            },
            { root: true },
          )
        }
      },
      // Out of the trash list: the medias are back where they were
      async restoreMedias({ commit, rootGetters, dispatch }, { ids } = {}) {
        const res = await apiRestoreConversations(
          rootGetters["organizations/getCurrentOrganizationScope"],
          ids,
        )
        if (res && res.status === "success") {
          commit("deleteMedias", ids)
          commit("clearSelectedMedias")
          dispatch("folders/fetchFolders", null, { root: true })
          dispatch(
            "system/addNotification",
            {
              type: "success",
              message: i18n.tc("media_explorer.trash.restored", ids.length),
            },
            { root: true },
          )
        } else {
          dispatch(
            "system/addNotification",
            {
              type: "error",
              message: i18n.t("media_explorer.trash.error_restoring"),
            },
            { root: true },
          )
        }
      },
      async deleteSelected({ state, dispatch }) {
        const ids = state.selectedMedias.map((m) => m._id)
        if (ids.length) {
          await dispatch("deleteMedia", ids)
        }
      },
      setSelectedTagIds({ commit }, ids) {
        commit("setSelectedTagIds", ids)
      },
      toggleSelectedTagId({ commit }, id) {
        commit("toggleSelectedTagId", id)
      },
      clearSelectedTagIds({ commit }) {
        commit("clearSelectedTagIds")
      },
      toggleSidebarFilterTagId({ commit }, id) {
        commit("toggleSidebarFilterTagId", id)
      },
      clearSidebarFilterTagIds({ commit }) {
        commit("clearSidebarFilterTagIds")
      },
      clearSelectedMedias({ commit }) {
        commit("clearSelectedMedias")
      },
      selectAll({ commit, getters }) {
        commit("setAutoselectMedias", true)
        commit("setSelectedMedias", getters["all"])
      },
      setFilterStatus({ commit }, status) {
        commit("setFilterStatus", status)
      },
      // A media already listed (websocket event after a reload) is skipped.
      async prependMedias({ commit, state }, medias) {
        const resolved = await Promise.all(
          medias.map(async (m) => {
            if (typeof m === "string") return await apiGetConversationById(m)
            if (m?._id) return m
            return null
          }),
        )
        const newMedias = resolved.filter(
          (m) => m?._id && !state.medias.some((listed) => listed._id === m._id),
        )
        commit("prependMedias", newMedias)
      },
    },
  }
}
