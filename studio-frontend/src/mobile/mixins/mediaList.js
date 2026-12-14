import {
  connectRealtime,
  realtimeState,
  watchOrganizationMedia,
  stopWatchingMedia,
} from "@/mobile/services/realtime/mediaUpdates.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"

// Media list of the host's organizationId (the active workspace on the
// media page), for one status ("done" or "processing"). Reads the media
// lists of the organization's store module (org/<organizationId>/media/
// <status>); realtime updates land there.
export const mediaListMixin = {
  mixins: [organizationStoreMixin],
  data() {
    return { status: "done", query: "", loading: false, loadingMore: false }
  },
  computed: {
    // Media list of the organization's module, relative to it
    mediaListName() {
      return `media/${this.status}`
    },
    medias() {
      return this.org.get(`${this.mediaListName}/all`, [])
    },
    hasMore() {
      return this.org.get(`${this.mediaListName}/hasMore`, false)
    },
    reconnectionCount() {
      return realtimeState().reconnectionCount
    },
  },
  watch: {
    status: "reloadMedias",
    "$route.params.folderId": "reloadMedias",
    organizationId(newId, oldId) {
      if (newId && newId !== oldId) this.watchAndReload()
    },
    // The socket re-watches the media by itself after an outage, but what
    // happened during it is lost: reload.
    reconnectionCount: "reloadMedias",
  },
  created() {
    this.watchAndReload()
  },
  beforeDestroy() {
    stopWatchingMedia()
  },
  methods: {
    // Subscribed before connecting: the socket attaches the feed once
    // connected, and a page left meanwhile has already unsubscribed.
    async watchAndReload() {
      watchOrganizationMedia(this.organizationId)
      connectRealtime()
      await this.reloadMedias()
    },
    // The inbox (no folder in the route) and a search span every folder;
    // inside a folder the list is that folder's media.
    listFolderId() {
      if (this.query) return undefined
      return this.$route.params.folderId ?? undefined
    },
    async reloadMedias() {
      this.loading = true
      this.org.commit(`${this.mediaListName}/setSearchQuery`, this.query)
      this.org.commit(`${this.mediaListName}/setSortField`, "created")
      this.org.commit(`${this.mediaListName}/setSortOrder`, -1)
      await this.org
        .dispatch(`${this.mediaListName}/load`, {
          folderId: this.listFolderId(),
        })
        .catch((error) => console.error("Media list load failed", error))
      this.loading = false
    },
    async loadMore() {
      if (this.loadingMore || !this.hasMore) return
      this.loadingMore = true
      await this.org
        .dispatch(`${this.mediaListName}/loadNextPage`, {
          folderId: this.listFolderId(),
        })
        .catch((error) => console.error("Media list load failed", error))
      this.loadingMore = false
    },
    searchMedias(query) {
      this.query = query
      clearTimeout(this.searchTimer)
      this.searchTimer = setTimeout(this.reloadMedias, 300)
    },
    async deleteMedia(media) {
      await this.org
        .dispatch(`${this.mediaListName}/deleteMedias`, { ids: [media._id] })
        .catch((error) => console.error("Media delete failed", error))
    },
  },
}
