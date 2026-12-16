import {
  apiGetAudioFileFromConversation,
  apiUpdateConversation,
} from "@/api/studio-api/conversation.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"

// Shared by the right panel and its overview components. The overview
// components declare `organizationId`, the organization of the selected
// medias (null when they span several); the wrapping panel declares none.
export const mediaExplorerRightPanelMixin = {
  props: {},
  data() {
    return {
      otherOrganizationLoading: false,
    }
  },
  computed: {
    // Organizations of the selected medias; a media without one belongs to
    // the list shown, the active organization's
    selectedMediasOrganizationIds() {
      const activeOrganizationId =
        this.$store.getters["organizations/activeOrganizationId"]
      return new Set(
        this.selectedMedias.map(
          (media) => media.organization?.organizationId ?? activeOrganizationId,
        ),
      )
    },
    // Favorites and shared lists mix organizations: no folder, tag or
    // deletion applies to all of them, as for a member without rights
    spansSeveralOrganizations() {
      return this.selectedMediasOrganizationIds.size > 1
    },
    readOnly() {
      return (
        this.spansSeveralOrganizations ||
        this.selectedMedias.some((m) => this.mediaRight(m._id) < 4)
      )
    },
    // Medias of another organization than the active one (favorites,
    // shared). Never for the wrapping panel, which has no organization.
    isOtherOrganizationMedia() {
      return (
        Boolean(this.organizationId) &&
        this.organizationId !==
          this.$store.getters["organizations/activeOrganizationId"]
      )
    },
    // Another organization the user belongs to, whose store can be loaded.
    // A media shared from an organization the user is not in keeps the
    // cross-organization tags (getTagById).
    isOtherMemberOrganizationMedia() {
      return (
        this.isOtherOrganizationMedia &&
        this.$store.getters["organizations/isInOrganization"](
          this.organizationId,
        )
      )
    },
    // Tags of the panel's organization: `this.org`, the component's
    // organizationStoreMixin. For another organization, its whole list: the
    // page's folder means nothing there.
    getTags() {
      if (!this.org) return []
      return this.org.get(
        this.isOtherOrganizationMedia ? "tags/allTags" : "tags/tags",
        [],
      )
    },
  },
  watch: {
    organizationId: {
      handler: "loadOtherOrganization",
      immediate: true,
    },
  },

  methods: {
    // The router loads the active organization; another one is loaded when
    // one of its medias is shown. Its module brings the members and the
    // voiceprint collections (organizations/ensureOrganization); the panel
    // also reads its tags and, in SaaS, its plan usage.
    async loadOtherOrganization() {
      this.otherOrganizationLoading = this.isOtherMemberOrganizationMedia
      if (!this.isOtherMemberOrganizationMedia) return
      const organizationId = this.organizationId
      try {
        const organizationStore = await ensureOrganizationStore(
          this.$store,
          organizationId,
        )
        await Promise.all([
          organizationStore.get("tags/allTags", []).length === 0 &&
            organizationStore.dispatch("tags/fetchAllTags"),
          this.$store.getters["apiStatus/isSaas"] &&
            !organizationStore.state("billing/usage") &&
            organizationStore.dispatch("billing/fetchUsage"),
        ])
      } catch (error) {
        console.error(`Organization ${organizationId} load failed`, error)
      } finally {
        // A later selection owns the loading state now
        if (organizationId === this.organizationId) {
          this.otherOrganizationLoading = false
        }
      }
    },
    // A favorite or shared media may carry tags of another organization
    getTagById(tagId) {
      return (
        this.getTags.find((tag) => tag._id === tagId) ??
        this.$store.getters["tags/getCrossOrganizationTagById"](tagId)
      )
    },

    formatDate(dateString, options = {}) {
      if (!dateString) return ""
      const date = new Date(dateString)
      const defaultOptions = {
        year: "numeric",
        month: "short",
        day: "numeric",
      }
      return date.toLocaleDateString(this.$i18n.locale, {
        ...defaultOptions,
        ...options,
      })
    },

    formatDuration(duration) {
      if (!duration) return ""
      const hours = Math.floor(duration / 3600)
      const minutes = Math.floor((duration % 3600) / 60)
      const seconds = Math.floor(duration % 60)

      if (hours > 0) {
        return `${hours}h ${minutes}m ${seconds}s`
      } else {
        return `${minutes}m ${seconds}s`
      }
    },

    isFromSession(media) {
      return !!media?.type?.from_session_id
    },

    // Media property update method
    async updateMediaProperty(mediaId, propertyName, value) {
      try {
        const payload = { [propertyName]: value }
        const response = await apiUpdateConversation(mediaId, payload)

        if (response.status === "success") {
          // Update the media in the inbox store
          const currentMedia =
            this.$store.getters[`${this.storeScope}/getMediaById`](mediaId)
          if (currentMedia) {
            const updatedMedia = { ...currentMedia, [propertyName]: value }
            this.$store.dispatch(`${this.storeScope}/updateMedia`, {
              mediaId,
              media: updatedMedia,
            })
            return updatedMedia
          }

          return true
        } else {
          throw new Error(response.error || "Update failed")
        }
      } catch (error) {
        console.error("Error updating media property:", error)
        throw error
      }
    },

    // Move (or uncategorize if folderId is null), then keep the medias flagged
    // moved-out (greyed) instead of removing them so an open overview stays put.
    // Through `this.org`, the medias' organization: the component's
    // organizationStoreMixin.
    async moveMediasToFolder(folderId, mediaIds) {
      if (!mediaIds.length) return
      if (folderId) {
        await this.org.dispatch("folders/moveConversationsToFolder", {
          folderId,
          conversationIds: mediaIds,
        })
      } else {
        await this.org.dispatch("folders/uncategorizeConversations", {
          conversationIds: mediaIds,
        })
      }
      this.org
        .dispatch("folders/fetchFolders")
        .catch((error) => console.error("cannot reload the folders", error))
      this.$store.dispatch(`${this.storeScope}/updateMedias`, {
        mediaIds,
        media: { folderId: folderId || null, _movedOut: true },
        patch: true,
      })
    },

    // Common tag handling methods. The tag is created in the panel's
    // organization; the media is patched in the list shown (storeScope).
    async createAndAddTag(tag, mediaId) {
      const newTag = await this.org.dispatch("tags/createTag", tag)

      if (mediaId) {
        await this.addTagToMedia(newTag, mediaId)
      }

      return newTag
    },

    async addTagToMedia(tag, mediaId) {
      await this.$store.dispatch("tags/addTagToMedia", {
        mediaListNamespace: this.storeScope,
        mediaId,
        tagId: tag._id,
      })
    },

    async removeTagFromMedia(tag, mediaId) {
      await this.$store.dispatch("tags/removeTagFromMedia", {
        mediaListNamespace: this.storeScope,
        mediaId,
        tagId: tag._id,
      })
    },

    // Media download methods
    async downloadMediaFile(media) {
      if (!media || !media._id) return

      try {
        const fileName = media.name || media.title || `media_${media._id}`
        const fileExtension = this.getMediaFileExtension(media)

        const response = await apiGetAudioFileFromConversation(media._id, false)

        if (response?.status === "success") {
          const audioBlob = response.data
          const audioUrl = URL.createObjectURL(audioBlob)

          const link = document.createElement("a")
          link.href = audioUrl
          link.download = `${fileName}${fileExtension}`
          link.click()

          URL.revokeObjectURL(audioUrl)

          return true
        }
        return false
      } catch (error) {
        console.error("Error downloading media:", error)
        return false
      }
    },

    async downloadMultipleMediaFiles(medias) {
      if (!medias || medias.length === 0) return

      const results = []

      for (const media of medias) {
        try {
          const success = await this.downloadMediaFile(media)
          results.push({ media, success })

          // Add a small delay between downloads to avoid overwhelming the server
          if (medias.length > 1) {
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        } catch (error) {
          console.error(`Error downloading media ${media._id}:`, error)
          results.push({ media, success: false })
        }
      }

      return results
    },

    getMediaFileExtension(media) {
      // Try to get extension from metadata
      if (media.metadata?.audio?.filename) {
        const filename = media.metadata.audio.filename
        const lastDot = filename.lastIndexOf(".")
        if (lastDot > 0) {
          return filename.substring(lastDot)
        }
      }

      // Default to mp3 if no extension found
      return ".mp3"
    },
  },
}
