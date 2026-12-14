import {
  apiGetGenericConversationsList,
  apiGetGenericConversationsCount,
  apiDeleteMultipleConversation,
  apiGetConversationById,
} from "@/api/studio-api/conversation"
import i18n from "@/i18n"
import conversationsPerPage from "@/const/conversationsPerPage"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import USER_RIGHTS from "@/const/userRights"
import Vue from "vue"
import { groupMediaIdsByOrganization } from "@/tools/media/groupMediaIdsByOrganization.js"
import { computeMediaOrganizationIds } from "@/tools/media/computeMediaOrganizationIds.js"
import { computeOrganizationModulePath } from "@/tools/store/computeOrganizationModulePath.js"
import { getStoreModuleState } from "@/tools/store/getStoreModuleState.js"
import { computeMediaListStoreType } from "@/tools/store/computeMediaListStoreType.js"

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

// Resolves to the ids the API deleted, by organization. Each media goes
// through its own organization: favorites and shared span several.
async function deleteMediasThroughApi(ids, medias, organizationId) {
  const groups = groupMediaIdsByOrganization(ids, medias, organizationId)
  return await Promise.all(groups.map(deleteMediaGroup))
}

async function deleteMediaGroup({ organizationId, ids }) {
  if (!organizationId) {
    console.error("Medias of an unknown organization not deleted", ids)
    return { organizationId, ids: [] }
  }
  const res = await apiDeleteMultipleConversation(organizationId, ids)
  return { organizationId, ids: res?.status === "success" ? ids : [] }
}

function isOrganizationModuleRegistered(rootState, organizationId) {
  const namespace = computeOrganizationModulePath(organizationId).join("/")
  return getStoreModuleState(rootState, namespace) !== undefined
}

// A media list. organizationId: the organization whose list it is, null for
// the lists spanning organizations (favorites, shared). apiScope: the route
// listing it. status: the transcription state listed, null for every one.
// Nothing in here reads the "current organization".
export default function createMediaModule({
  organizationId,
  apiScope,
  status,
}) {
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
      getMediaById: (s) => (mediaId) => {
        return s.medias.find((m) => m._id === mediaId)
      },
      getSelfMediaRight(state, getters, rootState, rootGetters) {
        return (id) => {
          const conv = getters.getMediaById(id)
          // The media's organization: favorites and shared span several
          const mediaOrganizationId =
            conv?.organization?.organizationId ?? organizationId
          // Impersonating, every request goes with the read-only backoffice
          // token, whatever the media's organization (favorites included)
          if (rootGetters["organizations/isImpersonating"]) {
            return USER_RIGHTS.READ
          }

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
            rootGetters["organizations/getRoleInOrganization"](
              mediaOrganizationId,
            )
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
      // A media already listed is skipped: the next page may overlap the list
      // (see loadNextPage)
      appendMedias(state, medias) {
        const listedIds = new Set(state.medias.map((media) => media._id))
        const newMedias = medias.filter((media) => !listedIds.has(media._id))
        state.medias = [...state.medias, ...newMedias]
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
      setSortField(state, field) {
        state.sortField = field
      },
      setSortOrder(state, order) {
        state.sortOrder = order
      },
    },

    actions: {
      async load(
        { state, commit, dispatch, getters },
        { page = 0, append = false, folderId, signal } = {},
      ) {
        try {
          const data = await apiGetGenericConversationsList(
            apiScope,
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
          if (organizationId === null) {
            dispatch("ensureMediaOrganizations", data.list)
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
      // Lists spanning organizations: a media's owner, rights and tags are
      // read from its organization's module. Registered for the
      // organizations the user belongs to only, without waiting for them.
      ensureMediaOrganizations({ dispatch, rootState, rootGetters }, medias) {
        const organizationIds = computeMediaOrganizationIds(medias).filter(
          (id) =>
            rootGetters["organizations/isInOrganization"](id) &&
            !isOrganizationModuleRegistered(rootState, id),
        )
        for (const id of organizationIds) {
          dispatch("organizations/ensureOrganization", id, {
            root: true,
          }).catch((error) =>
            console.error(`Organization ${id} store not ready`, error),
          )
        }
      },
      // The sidebar shows the trash only when it holds medias
      reloadTrashCount({ dispatch, rootState }, trashOrganizationId) {
        if (!isOrganizationModuleRegistered(rootState, trashOrganizationId)) {
          return
        }
        const trash = computeMediaListStoreType(trashOrganizationId, "trash")
        dispatch(`${trash}/loadStatusCount`, null, { root: true }).catch(
          (error) => console.error("Trash count load failed", error),
        )
      },
      async loadStatusCount({ commit, getters }) {
        const count = await apiGetGenericConversationsCount(apiScope, {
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
      // The page is computed from the medias listed, not from the last page
      // loaded: medias left the list (restored, deleted, moved) or came on
      // top of it (websocket) since, which shifts the pages of the API. The
      // page may then overlap the list; a page bringing nothing new is
      // skipped.
      async loadNextPage({ state, dispatch }, { folderId } = {}) {
        const listedCount = state.medias.length
        let page = Math.floor(listedCount / conversationsPerPage)
        let loaded = await dispatch("load", { page, append: true, folderId })
        while (
          loaded &&
          state.medias.length === listedCount &&
          state.pagination.hasMore
        ) {
          page += 1
          loaded = await dispatch("load", { page, append: true, folderId })
        }
        return loaded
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
      // callApi false: already gone elsewhere (websocket event), the medias
      // only leave the list
      async deleteMedias(
        { state, commit, dispatch },
        { ids, callApi = true } = {},
      ) {
        if (!callApi) {
          commit("deleteMedias", ids)
          commit("clearSelectedMedias")
          return
        }

        const deletedGroups = await deleteMediasThroughApi(
          ids,
          [...state.selectedMedias, ...state.medias],
          organizationId,
        )
        const deletedIds = deletedGroups.flatMap((group) => group.ids)
        if (deletedIds.length > 0) {
          commit("deleteMedias", deletedIds)
          commit("clearSelectedMedias")
        }
        // A deleted media goes to the trash of its organization
        for (const group of deletedGroups) {
          if (group.ids.length > 0) {
            dispatch("reloadTrashCount", group.organizationId)
          }
        }
        if (deletedIds.length < ids.length) {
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
