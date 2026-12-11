import { computePageOrganizationId } from "@/tools/store/computePageOrganizationId.js"
import { mapGetters } from "vuex"
import { apiDuplicateConversation } from "@/api/studio-api/conversation"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { getStoreModuleState } from "@/tools/store/getStoreModuleState.js"
import { computeMediaListStoreType } from "@/tools/store/computeMediaListStoreType.js"

export const mediaScopeMixin = {
  computed: {
    // Organization of the media list shown: the page's, or the default one
    // on user settings (the sidebar showing the list lives there too). Not
    // the host's organizationId: items and panels override it with their
    // media's organization.
    mediaListOrganizationId() {
      return computePageOrganizationId(
        this.$route,
        this.$store.getters["organizations/getDefaultOrganizationId"],
      )
    },
    // Namespace of the store module of the media list shown
    storeScope() {
      return computeMediaListStoreType(
        this.mediaListOrganizationId,
        this.getCurrentMediaList,
      )
    },
    ...mapGetters("organizations", [
      "isOrganizationMediaList",
      "getCurrentMediaList",
    ]),
    // State of the media list shown, undefined until its module is there
    mediaListState() {
      return getStoreModuleState(this.$store.state, this.storeScope)
    },
    isSelectAll() {
      return this.mediaListState?.autoselectMedias ?? false
    },
    selectedTagsIds() {
      return this.mediaListState?.selectedTagIds ?? []
    },
    searchValue() {
      return this.$store.getters[`${this.storeScope}/search`]
    },
    hasActiveSearch() {
      return !!this.searchValue || this.selectedTagsIds.length > 0
    },
    // The medias listed are those of the trash
    isTrashScope() {
      return this.getCurrentMediaList === "trash"
    },
    processingCount() {
      return createOrganizationStoreAccessor(
        this.$store,
        this.mediaListOrganizationId,
      ).get("media/processing/statusCount", 0)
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
