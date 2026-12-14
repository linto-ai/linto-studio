<template>
  <!-- Medias of another organization: its store loads first -->
  <Loading v-if="otherOrganizationLoading" block />
  <div v-else class="media-explorer-right-panel-multi flex col flex1">
    <!-- Selected medias preview -->
    <div class="selected-medias-preview">
      <div class="preview-header">
        <h4 class="section-title field-label">
          {{ $t("media_explorer.panel.selected_medias") }}
        </h4>
        <Button
          @click="clearSelection"
          icon="minus-circle"
          size="sm"
          variant="tertiary" />
      </div>

      <div class="medias-list">
        <div
          v-for="media in selectedMedias"
          :key="media._id"
          class="media-preview-item">
          <ph-icon
            :name="isFromSession(media) ? 'microphone' : 'file-audio'"
            color="neutral" />
          <div class="media-info">
            <span class="media-title">{{ media.title || media.name }}</span>
            <span class="media-date">{{ formatDate(media.created) }}</span>
            <div class="media-tags" v-if="getMediaTags(media).length > 0">
              <Tooltip
                v-for="tag in getMediaTags(media)"
                :key="tag._id"
                :text="tag.name"
                position="bottom">
                <div
                  class="tag-bullet"
                  :style="{ backgroundColor: tag.color || '#ccc' }"></div>
              </Tooltip>
            </div>
          </div>
          <Button
            @click="removeMediaFromSelection(media)"
            icon="minus-circle"
            size="sm"
            variant="tertiary" />
        </div>
      </div>
    </div>

    <!-- Bulk actions -->
    <div class="media-section bulk-actions">
      <h4 class="section-title field-label">
        {{ $t("media_explorer.panel.bulk_actions") }}
      </h4>

      <div class="actions-container">
        <Button
          @click="handleBulkDownload"
          :loading="downloadLoading"
          :disabled="selectedMedias.length === 0"
          icon="download"
          variant="secondary"
          size="sm">
          {{
            downloadLoading
              ? $t("media_explorer.panel.downloading")
              : $t("media_explorer.panel.download_selected")
          }}
        </Button>
      </div>
    </div>

    <!-- Bulk tag management -->
    <div class="media-section bulk-tag-management">
      <h4 class="section-title field-label">
        {{ $t("media_explorer.panel.manage_tags") }}
      </h4>

      <!-- Tag management mode -->
      <div class="actions-container">
        <InputSelector
          mode="tags"
          :tags="getTags"
          :selectedTagsIds="selectedTagsIds"
          :find-tag="getTagById"
          @create="handleCreateAndAddTag"
          @add="handleAddTagToAll"
          @remove="handleRemoveTagFromAll"
          :readonly="readOnly"
          :placeholder="$t('media_explorer.panel.add_tag_to_all')" />
      </div>

      <!-- Read-only message when no common tags -->
      <div v-if="commonTags.length === 0" class="no-common-tags">
        <span class="no-tags-message">
          {{ $t("media_explorer.panel.no_common_tags") }}
        </span>
      </div>
    </div>

    <!-- Bulk move to folder -->
    <div class="media-section" v-if="!readOnly && isOrganizationMediaList">
      <h4 class="section-title field-label">{{ $t("folders.folder") }}</h4>
      <FolderPickerField
        :organization-id="organizationId"
        :value="commonFolderId"
        :mixed="isInSeveralFolders"
        :readonly="hasProcessingMedia"
        :title="folderPickerTitle"
        :confirm-label="computeFolderConfirmLabel"
        @change="handleBulkFolderChange" />
    </div>

    <div class="media-section" v-if="!readOnly && isOrganizationMediaList">
      <h4 class="section-title field-label">
        {{ $t("media_explorer.panel.danger_zone") }}
      </h4>
      <div class="actions-container">
        <Button
          @click="handleDelete"
          :label="$t('media_explorer.delete')"
          icon="trash"
          variant="secondary"
          size="sm"
          intent="destructive" />
      </div>
    </div>

    <!-- Delete modal for multiple medias -->
    <ModalDeleteConversations
      :visible="showDeleteModal"
      :medias="selectedMedias"
      @close="handleDeleteModalClose"
      @confirm="handleDeleteConfirm"
      @cancel="handleDeleteCancel" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import { mediaScopeMixin } from "@/mixins/mediaScope"

import InputSelector from "@/components/atoms/InputSelector.vue"
import Tooltip from "@/components/atoms/Tooltip.vue"
import Loading from "@/components/atoms/Loading.vue"
import ModalDeleteConversations from "./ModalDeleteConversations.vue"
import { mediaExplorerRightPanelMixin } from "@/mixins/mediaExplorerRightPanel.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import FolderPickerField from "@/components/folderPicker/FolderPickerField.vue"
import { computePluralChoice } from "@/tools/computePluralChoice.js"

export default {
  name: "MediaExplorerRightPanelMulti",
  mixins: [
    mediaExplorerRightPanelMixin,
    mediaScopeMixin,
    organizationStoreMixin,
  ],
  components: {
    InputSelector,
    Tooltip,
    Loading,
    ModalDeleteConversations,
    FolderPickerField,
  },
  props: {
    selectedMedias: {
      type: Array,
      default: () => [],
    },
    selectedMediaIds: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      downloadLoading: false,
      bulkTitle: "",
      bulkDescription: "",
      showDeleteModal: false,
    }
  },
  computed: {
    // The organization of the selected medias; none when they span several
    // (the panel is then read-only, see spansSeveralOrganizations)
    mediaOrganizationId() {
      if (this.spansSeveralOrganizations) return null
      return [...this.selectedMediasOrganizationIds][0] ?? null
    },
    // The panel acts on the medias' organization: its tags and folders
    organizationId() {
      return this.mediaOrganizationId
    },
    selectedFolderIds() {
      return new Set(this.selectedMedias.map((media) => media.folderId ?? null))
    },
    isInSeveralFolders() {
      return this.selectedFolderIds.size > 1
    },
    // The folder all the selected media share; when they are spread over
    // several folders, null: the picker then starts above every folder.
    commonFolderId() {
      if (this.isInSeveralFolders) return null
      return [...this.selectedFolderIds][0] ?? null
    },
    folderPickerTitle() {
      const count = this.selectedMedias.length
      return this.$tc(
        "folders.picker.move_title",
        computePluralChoice(count, this.$i18n.locale),
        { count, name: this.selectedMedias[0]?.name },
      )
    },
    ...mapGetters("user", { userInfo: "getUserInfos" }),
    ...mapGetters("organizations", {
      isOrganizationMediaList: "isOrganizationMediaList",
    }),
    hasProcessingMedia() {
      return this.selectedMedias.some((m) => {
        const state = m?.jobs?.transcription?.state
        return state !== "done"
      })
    },
    commonTags() {
      if (this.selectedMedias.length === 0) return []

      // Get tags that are present in ALL selected medias
      const allMediaTags = this.selectedMedias.map((media) => media.tags || [])

      if (allMediaTags.length === 0) return []

      // Find intersection of all tag arrays
      const commonTagIds = allMediaTags.reduce((common, mediaTags) => {
        return common.filter((tagId) => mediaTags.includes(tagId))
      }, allMediaTags[0])

      return commonTagIds
        .map((tagId) => this.getTagById(tagId))
        .filter((tag) => !!tag)
    },
  },
  methods: {
    computeFolderConfirmLabel(name) {
      return this.$t("folders.picker.move_confirm", { name })
    },
    clearSelection() {
      this.$emit("update:selectedMediaIds", [])
    },

    removeMediaFromSelection(media) {
      const newSelection = this.selectedMediaIds.filter(
        (id) => id !== media._id,
      )
      this.$emit("update:selectedMediaIds", newSelection)
    },

    handleBulkExport() {
      // TODO: Implement bulk export functionality
    },

    async handleCreateAndAddTag(tag) {
      if (this.isTagManagementReadOnly) return
      const newTag = await this.createAndAddTag(tag)
      await this.handleAddTagToAll(newTag)
    },

    async handleAddTagToAll(tag) {
      if (this.isTagManagementReadOnly) return
      // Filter medias that don't already have this tag
      const mediasToUpdate = this.selectedMedias.filter(
        (media) => !media.tags || !media.tags.includes(tag._id),
      )

      if (mediasToUpdate.length === 0) {
        // All selected medias already have this tag
        return
      }

      const promises = mediasToUpdate.map((media) =>
        this.addTagToMedia(tag, media._id),
      )
      await Promise.all(promises)
    },

    async handleRemoveTagFromAll(tag) {
      if (this.isTagManagementReadOnly) return
      // Filter medias that actually have this tag
      const mediasToUpdate = this.selectedMedias.filter(
        (media) => media.tags && media.tags.includes(tag._id),
      )

      if (mediasToUpdate.length === 0) {
        // No selected medias have this tag
        return
      }

      const promises = mediasToUpdate.map((media) =>
        this.removeTagFromMedia(tag, media._id),
      )
      await Promise.all(promises)
    },

    getMediaTags(media) {
      if (!media?.tags) return []
      return media.tags
        .map((tagId) => this.getTagById(tagId))
        .filter((tag) => !!tag)
    },

    async handleBulkTitleChange(newTitle) {
      if (!newTitle.trim() || this.selectedMedias.length === 0) return

      try {
        const promises = this.selectedMedias.map((media) =>
          this.updateMediaProperty(media._id, "title", newTitle),
        )
        await Promise.all(promises)

        this.$store.dispatch("system/addNotification", {
          type: "success",
          message: this.$t("media_explorer.panel.bulk_title_updated", {
            count: this.selectedMedias.length,
          }),
        })
        this.bulkTitle = ""
      } catch (error) {
        console.error("Bulk title update error:", error)
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.bulk_update_error"),
        })
      }
    },

    async handleBulkDescriptionChange(newDescription) {
      if (!newDescription.trim() || this.selectedMedias.length === 0) return

      try {
        const promises = this.selectedMedias.map((media) =>
          this.updateMediaProperty(media._id, "description", newDescription),
        )
        await Promise.all(promises)

        this.$store.dispatch("system/addNotification", {
          type: "success",
          message: this.$t("media_explorer.panel.bulk_description_updated", {
            count: this.selectedMedias.length,
          }),
        })
        this.bulkDescription = ""
      } catch (error) {
        console.error("Bulk description update error:", error)
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.bulk_update_error"),
        })
      }
    },

    async handleBulkDownload() {
      if (this.downloadLoading || this.selectedMedias.length === 0) return

      this.downloadLoading = true

      try {
        const results = await this.downloadMultipleMediaFiles(
          this.selectedMedias,
        )
        const successCount = results.filter((r) => r.success).length
        const totalCount = results.length

        if (successCount === totalCount) {
          // All downloads successful
          this.$store.dispatch("system/addNotification", {
            type: "success",
            message: this.$t("media_explorer.panel.download_multiple_success", {
              count: successCount,
            }),
          })
        } else if (successCount > 0) {
          // Partial success
          this.$store.dispatch("system/addNotification", {
            type: "warning",
            message: this.$t("media_explorer.panel.download_multiple_partial", {
              success: successCount,
              total: totalCount,
            }),
          })
        } else {
          // All failed
          this.$store.dispatch("system/addNotification", {
            type: "error",
            message: this.$t("media_explorer.panel.download_multiple_error"),
          })
        }
      } catch (error) {
        console.error("Bulk download error:", error)
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.download_multiple_error"),
        })
      } finally {
        this.downloadLoading = false
      }
    },

    async handleBulkFolderChange(folderId) {
      // Media already in that folder stay out of the move.
      const mediaIds = this.selectedMedias
        .filter((media) => (media.folderId ?? null) !== folderId)
        .map((media) => media._id)
      if (mediaIds.length === 0) return
      try {
        await this.moveMediasToFolder(folderId, mediaIds)
      } catch (error) {
        console.error("Bulk folder move error:", error)
      }
    },

    handleDelete() {
      this.showDeleteModal = true
    },

    handleDeleteModalClose() {
      this.showDeleteModal = false
    },

    handleDeleteConfirm() {
      // The deletion is handled by the modal component
      this.showDeleteModal = false
      // Clear selection after deletion
      this.clearSelection()
    },

    handleDeleteCancel() {
      this.showDeleteModal = false
    },
  },
}
</script>

<style scoped>
.media-explorer-right-panel-multi {
  padding: 1rem;
  gap: 1.5rem;
  overflow-y: auto;
}

.media-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* Typographic identity comes from the shared .field-label utility class —
   only layout stays local here. */
.section-title {
  display: block;
  margin: 0;
}

.actions-container {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.selected-medias-preview {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.medias-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 200px;
  overflow-y: auto;
  overflow-x: hidden;
  padding-bottom: 1rem;
}

.media-preview-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background-color: var(--background-tertiary);
  border-radius: 6px;
  border: 1px solid var(--neutral-20);
}

.media-info {
  display: flex;
  flex-direction: column;
  gap: 0.05rem;
  flex: 1;
  min-width: 0;
}

.media-title {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.media-date {
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.media-tags {
  display: flex;
  gap: 0.25rem;
  margin-top: 0.25rem;
  flex-wrap: wrap;
}

.tag-bullet {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.tag-bullet:hover {
  transform: scale(1.2);
}

.bulk-actions {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.bulk-tag-management {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.no-common-tags {
  padding: 0.75rem;
  text-align: center;
}

.no-tags-message {
  font-size: 0.875rem;
  color: var(--text-secondary);
  font-style: italic;
}
</style>
