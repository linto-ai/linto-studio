import { mapGetters } from "vuex"
import { apiDuplicateConversation } from "@/api/studio-api/conversation"

export const mediaScopeMixin = {
  computed: {
    storeScope() {
      return this.getStoreScope
    },
    ...mapGetters("organizations", [
      "getCurrentScope",
      "getCurrentOrganizationScope",
      "getCurrentFilterStatus",
      "getStoreScope",
    ]),
    isSelectAll() {
      const value =
        this.$store.state[this.storeScope]?.autoselectMedias ?? false
      return value
    },
    selectedTagsIds() {
      return this.$store.state[this.storeScope]?.selectedTagIds ?? []
    },
    searchValue() {
      return this.$store.getters[`${this.storeScope}/search`]
    },
    hasActiveSearch() {
      return !!this.searchValue || this.selectedTagsIds.length > 0
    },
    // The medias listed are those of the trash
    isTrashScope() {
      return this.getCurrentFilterStatus === "trash"
    },
    processingCount() {
      return (
        this.$store.getters[
          `${this.getCurrentOrganizationScope}/processing/conversations/statusCount`
        ] || 0
      )
    },
  },
  methods: {
    clearSelectedMedias() {
      return this.$store.dispatch(`${this.storeScope}/clearSelectedMedias`)
    },
    selectAll() {
      return this.$store.dispatch(`${this.storeScope}/selectAll`)
    },
    toggleMediaSelection(media) {
      return this.$store.dispatch(
        `${this.storeScope}/toggleMediaSelection`,
        media,
      )
    },
    deleteMedias(ids) {
      return this.$store.dispatch(`${this.storeScope}/deleteMedias`, {
        ids: ids,
      })
    },
    restoreMedias(ids) {
      return this.$store.dispatch(`${this.storeScope}/restoreMedias`, {
        ids: ids,
      })
    },
    deleteMediasPermanently(ids) {
      return this.$store.dispatch(
        `${this.storeScope}/deleteMediasPermanently`,
        { ids: ids },
      )
    },
    toggleSelectedTag(tag) {
      return this.$store.dispatch(
        `${this.storeScope}/toggleSelectedTagId`,
        tag._id,
      )
    },
    clearSearch() {
      if (!this.hasActiveSearch) return
      this.$store.dispatch(`${this.storeScope}/setSearchQuery`, "")
      this.$store.dispatch(`${this.storeScope}/clearSelectedTagIds`)
    },
    mediaRight(mediaId) {
      const right =
        this.$store.getters[`${this.storeScope}/getSelfMediaRight`](mediaId)
      return right
    },
    async duplicateConversation(mediaId) {
      try {
        const result = await apiDuplicateConversation(mediaId)
        if (result.status === "success" && result.data?.conversationId) {
          await Promise.all([
            this.$store.dispatch(`${this.storeScope}/prependMedias`, [
              result.data.conversationId,
            ]),
            this.$store.dispatch(`${this.storeScope}/increaseCount`),
          ])
          return true
        }
        return false
      } catch (error) {
        console.error("Error duplicating conversation:", error)
        return false
      }
    },
  },
}
