<template>
  <div class="media-explorer-right-panel-item flex col flex1">
    <!-- Media of another organization: its store loads first -->
    <Loading v-if="otherOrganizationLoading" block />
    <!-- Media overview content -->
    <div v-else class="panel-body">
      <div class="media-overview">
        <!-- Primary entry point: the media workspace -->
        <div class="media-section media-section--open">
          <Button
            :to="transcriptionRoute"
            :disabled="isProcessing"
            icon="arrow-right"
            variant="primary"
            :label="$t('media_explorer.panel.open_media')" />
          <span class="open-media-hint">
            {{ $t("media_explorer.panel.open_media_hint") }}
          </span>
        </div>

        <!-- Media title -->
        <div class="media-section">
          <FormInput
            inputFullWidth
            :field="titleField"
            :readonly="readOnly"
            v-model="titleField.value"
            with-confirmation
            @on-confirm="handleTitleUpdate" />
        </div>

        <!-- Media description -->
        <div class="media-section media-section--description">
          <FormInput
            inputFullWidth
            :field="descriptionField"
            :readonly="readOnly"
            v-model="descriptionField.value"
            textarea
            with-confirmation
            @on-confirm="handleDescriptionUpdate" />
        </div>

        <!-- Media tags -->
        <div class="media-section">
          <h4 class="section-title field-label">
            {{ $t("media_explorer.panel.tags") }}
          </h4>
          <div class="tags-container">
            <InputSelector
              v-if="!readOnly"
              mode="tags"
              :tags="getTags"
              :selectedTagsIds="selectedMediaTags.map((t) => t._id)"
              :find-tag="getTagById"
              :readonly="readOnly"
              @create="handleCreateTag"
              @remove="handleRemoveTag"
              @add="handleAddTag" />
            <div v-else class="tags-readonly">
              <ChipTag
                v-for="tag in selectedMediaTags"
                :key="tag._id"
                :name="tag.name"
                :color="tag.color" />
              <span
                v-if="selectedMediaTags.length === 0"
                class="no-tags-message">
                {{ $t("media_explorer.panel.no_tags") }}
              </span>
            </div>
          </div>
        </div>

        <!-- Media folder -->
        <div class="media-section" v-if="isOrganizationMediaList">
          <h4 class="section-title field-label">{{ $t("folders.folder") }}</h4>
          <FolderPickerField
            :organization-id="organizationId"
            :value="reactiveSelectedMedia?.folderId || null"
            :readonly="readOnly || isProcessing"
            :title="folderPickerTitle"
            :confirm-label="computeFolderConfirmLabel"
            @change="handleFolderChange" />
        </div>

        <!-- Automatic deletion -->
        <div class="media-section">
          <template v-if="readOnly">
            <h4 class="section-title field-label">
              {{ $t("media_explorer.panel.expiration.label") }}
            </h4>
            <span>{{ expirationText }}</span>
          </template>
          <template v-else>
            <FormInput
              class="expiration-field"
              inputFullWidth
              :field="expirationField"
              v-model="expirationField.value"
              with-confirmation
              @on-confirm="handleExpirationUpdate">
              <template #content-after-input>
                <Tooltip
                  class="expiration-remove"
                  position="left"
                  :text="$t('media_explorer.panel.expiration.remove')">
                  <Button
                    type="button"
                    @click="saveExpiration(null)"
                    :disabled="!hasExpiration"
                    :aria-label="$t('media_explorer.panel.expiration.remove')"
                    icon="x"
                    variant="primary"
                    intent="destructive"
                    size="sm" />
                </Tooltip>
              </template>
            </FormInput>
            <span class="open-media-hint" v-if="!hasExpiration">
              {{ $t("media_explorer.panel.expiration.hint_none") }}
            </span>
          </template>
        </div>

        <!-- Actions section -->
        <div class="media-section">
          <h4 class="section-title field-label">
            {{ $t("media_explorer.panel.actions") }}
          </h4>
          <div class="actions-container">
            <Button
              @click="handleDownload"
              :loading="downloadLoading"
              icon="download"
              variant="secondary"
              size="sm">
              {{
                downloadLoading
                  ? $t("media_explorer.panel.downloading")
                  : $t("media_explorer.panel.download_media")
              }}
            </Button>
            <Button
              v-if="!isImpersonating"
              @click="handleDuplicate"
              :loading="duplicateLoading"
              :disabled="isProcessing"
              icon="copy"
              variant="secondary"
              size="sm">
              {{
                duplicateLoading
                  ? $t("media_explorer.panel.duplicating")
                  : $t("media_explorer.panel.duplicate")
              }}
            </Button>
            <Button
              :to="subtitlesRoute"
              :disabled="isProcessing"
              icon="closed-captioning"
              variant="secondary"
              size="sm"
              :label="$t('media_explorer.line.edit_subtitles')" />
          </div>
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
              intent="destructive"
              size="sm"
              color="tertiary" />
          </div>
        </div>
      </div>
    </div>

    <ModalDeleteConversations
      :visible="showDeleteModal"
      :medias="[selectedMedia]"
      @close="showDeleteModal = false" />
  </div>
</template>

<script>
import { mediaScopeMixin } from "@/mixins/mediaScope"

import InputSelector from "@/components/atoms/InputSelector.vue"
import ChipTag from "@/components/atoms/ChipTag.vue"
import Button from "@/components/atoms/Button.vue"
import Tooltip from "@/components/atoms/Tooltip.vue"
import Loading from "@/components/atoms/Loading.vue"
import ModalDeleteConversations from "./ModalDeleteConversations.vue"
import { mediaExplorerRightPanelMixin } from "@/mixins/mediaExplorerRightPanel.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import FormInput from "@/components/molecules/FormInput.vue"
import EMPTY_FIELD from "@/const/emptyField"
import FolderPickerField from "@/components/folderPicker/FolderPickerField.vue"
import getFullDate from "@/tools/date/getFullDate.js"
import incrementByNDays from "@/tools/date/incrementByNDays.js"
import dateInputToIso from "@/tools/date/dateInputToIso.js"
import { mapGetters } from "vuex"

export default {
  name: "MediaExplorerRightPanelItem",
  mixins: [
    mediaExplorerRightPanelMixin,
    mediaScopeMixin,
    organizationStoreMixin,
  ],
  components: {
    InputSelector,
    ChipTag,
    Button,
    Tooltip,
    Loading,
    ModalDeleteConversations,
    FormInput,
    FolderPickerField,
  },
  props: {
    selectedMedia: {
      type: [Object, null],
      default: null,
    },
    selectedMedias: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      showDeleteModal: false,
      downloadLoading: false,
      duplicateLoading: false,
      titleField: {
        ...EMPTY_FIELD,
        value: "",
        label: this.$t("media_explorer.panel.title"),
        placeholder: this.$t("media_explorer.panel.default_title"),
      },
      descriptionField: {
        ...EMPTY_FIELD,
        value: "",
        label: this.$t("media_explorer.panel.description"),
        placeholder: this.$t("media_explorer.panel.default_description"),
      },
      expirationField: {
        ...EMPTY_FIELD,
        value: "",
        label: this.$t("media_explorer.panel.expiration.label"),
        type: "date",
        // The date has to be a day to come
        customParams: { min: getFullDate(incrementByNDays(new Date(), 1)) },
      },
    }
  },
  computed: {
    // The media's organization, the active one for a media without it
    mediaOrganizationId() {
      return (
        this.selectedMedia?.organization?.organizationId ??
        this.activeOrganizationId
      )
    },
    // The panel acts on the media's organization: its tags and folders
    organizationId() {
      return this.mediaOrganizationId
    },
    // A media opens under its organization when the user belongs to it;
    // one shared from another organization opens under the active one (the
    // guard sends an organization the user is not in to the active one)
    linkOrganizationId() {
      return this.$store.getters["organizations/isInOrganization"](
        this.mediaOrganizationId,
      )
        ? this.mediaOrganizationId
        : this.activeOrganizationId
    },
    folderPickerTitle() {
      return this.$tc("folders.picker.move_title", 1, {
        name: this.reactiveSelectedMedia?.name,
      })
    },
    ...mapGetters("organizations", [
      "isOrganizationMediaList",
      "isImpersonating",
    ]),
    reactiveSelectedMedia() {
      return this.selectedMedia
    },
    transcriptionRoute() {
      return {
        name: "conversations transcription",
        params: {
          conversationId: this.reactiveSelectedMedia?._id,
          organizationId: this.linkOrganizationId,
        },
      }
    },
    subtitlesRoute() {
      return {
        name: "conversations subtitles",
        params: {
          conversationId: this.reactiveSelectedMedia?._id,
          organizationId: this.linkOrganizationId,
        },
      }
    },
    isProcessing() {
      const state = this.reactiveSelectedMedia?.jobs?.transcription?.state
      return state !== "done"
    },
    selectedMediaTags() {
      const media = this.reactiveSelectedMedia
      if (!media?.tags) return []
      return media.tags
        .map((tagId) => this.getTagById(tagId))
        .filter((tag) => !!tag)
    },
    hasExpiration() {
      return !!this.reactiveSelectedMedia?.expiresAt
    },
    expirationText() {
      if (!this.hasExpiration) {
        return this.$t("media_explorer.panel.expiration.never")
      }
      return this.formatDate(this.reactiveSelectedMedia.expiresAt, {
        month: "long",
      })
    },
  },
  watch: {
    reactiveSelectedMedia: {
      immediate: true,
      deep: true,
      handler(newMedia, oldMedia) {
        if (newMedia) {
          // Only update fields if the media actually changed or if it's the initial load
          if (
            !oldMedia ||
            newMedia._id !== oldMedia._id ||
            newMedia.name !== oldMedia.name ||
            newMedia.description !== oldMedia.description ||
            newMedia.expiresAt !== oldMedia.expiresAt
          ) {
            this.titleField.value = newMedia.name || ""
            this.descriptionField.value = newMedia.description || ""
            this.resetExpirationField()
          }
        } else {
          this.titleField.value = ""
          this.descriptionField.value = ""
          this.resetExpirationField()
        }
      },
    },
  },
  mounted() {
    this.initFields()
  },
  methods: {
    computeFolderConfirmLabel(name) {
      return this.$t("folders.picker.move_confirm", { name })
    },
    initFields() {
      if (this.reactiveSelectedMedia) {
        this.titleField.value =
          this.reactiveSelectedMedia.title ||
          this.reactiveSelectedMedia.name ||
          ""
        this.descriptionField.value =
          this.reactiveSelectedMedia.description || ""
        this.resetExpirationField()
      }
    },

    resetExpirationField() {
      const expiresAt = this.reactiveSelectedMedia?.expiresAt
      if (expiresAt) {
        this.expirationField.value = getFullDate(new Date(expiresAt))
      } else {
        this.expirationField.value = ""
      }
    },

    // An emptied date removes it, like the dedicated button
    async handleExpirationUpdate() {
      await this.saveExpiration(dateInputToIso(this.expirationField.value))
    },

    async saveExpiration(expiresAt) {
      if (!this.selectedMedia?._id) return
      let successMessage = this.$t("media_explorer.panel.expiration.updated")
      if (expiresAt === null) {
        successMessage = this.$t("media_explorer.panel.expiration.removed")
      }
      try {
        await this.updateMediaProperty(
          this.selectedMedia._id,
          "expiresAt",
          expiresAt,
        )
        this.$store.dispatch("system/addNotification", {
          type: "success",
          message: successMessage,
        })
      } catch (error) {
        console.error("Expiration update error:", error)
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.update_error"),
        })
      }
      // Back to the stored date, the new one or the previous one on error
      this.$nextTick(() => this.resetExpirationField())
    },

    async handleCreateTag(tag) {
      if (this.isTagManagementReadOnly) return
      await this.createAndAddTag(tag, this.selectedMedia._id)
    },

    async handleRemoveTag(tag) {
      if (this.isTagManagementReadOnly) return
      await this.removeTagFromMedia(tag, this.selectedMedia._id)
    },

    async handleAddTag(tag) {
      if (this.isTagManagementReadOnly) return
      await this.addTagToMedia(tag, this.selectedMedia._id)
    },

    async handleFolderChange(folderId) {
      const mediaId = this.selectedMedia?._id
      if (!mediaId) return
      // Same folder picked again: nothing to move.
      if (folderId === (this.reactiveSelectedMedia?.folderId || null)) return
      try {
        await this.moveMediasToFolder(folderId, [mediaId])
      } catch (error) {
        console.error("Folder change error:", error)
      }
    },

    handleDelete() {
      this.showDeleteModal = true
    },

    async handleTitleUpdate() {
      if (!this.selectedMedia?._id) return
      const trimmedTitle = this.titleField.value?.trim() || ""
      try {
        await this.updateMediaProperty(
          this.selectedMedia._id,
          "name",
          trimmedTitle,
        )

        // Force update of the title field from the store
        this.$nextTick(() => {
          const updatedMedia = this.reactiveSelectedMedia
          if (updatedMedia) {
            this.titleField.value = updatedMedia.name || ""
          }
        })

        this.$store.dispatch("system/addNotification", {
          type: "success",
          message: this.$t("media_explorer.panel.title_updated"),
        })
      } catch (error) {
        console.error("Title update error:", error)

        // Revert title field on error
        this.$nextTick(() => {
          const currentMedia = this.reactiveSelectedMedia
          if (currentMedia) {
            this.titleField.value = currentMedia.name || ""
          }
        })

        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.update_error"),
        })
      }
    },

    async handleDescriptionUpdate() {
      if (!this.selectedMedia?._id) return
      const trimmedDescription = this.descriptionField.value?.trim() || ""
      try {
        await this.updateMediaProperty(
          this.selectedMedia._id,
          "description",
          trimmedDescription,
        )

        // Force update of the description field from the store
        this.$nextTick(() => {
          const updatedMedia = this.reactiveSelectedMedia
          if (updatedMedia) {
            this.descriptionField.value = updatedMedia.description || ""
          }
        })

        this.$store.dispatch("system/addNotification", {
          type: "success",
          message: this.$t("media_explorer.panel.description_updated"),
        })
      } catch (error) {
        console.error("Description update error:", error)

        // Revert description field on error
        this.$nextTick(() => {
          const currentMedia = this.reactiveSelectedMedia
          if (currentMedia) {
            this.descriptionField.value = currentMedia.description || ""
          }
        })

        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.update_error"),
        })
      }
    },

    async handleDuplicate() {
      if (this.duplicateLoading || !this.reactiveSelectedMedia) return
      this.duplicateLoading = true
      try {
        const success = await this.duplicateConversation(
          this.reactiveSelectedMedia._id,
        )
        if (success) {
          this.$store.dispatch("system/addNotification", {
            type: "success",
            message: this.$t("media_explorer.panel.duplicate_success"),
          })
        } else {
          this.$store.dispatch("system/addNotification", {
            type: "error",
            message: this.$t("media_explorer.panel.duplicate_error"),
          })
        }
      } catch (error) {
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.duplicate_error"),
        })
      } finally {
        this.duplicateLoading = false
      }
    },

    async handleDownload() {
      if (this.downloadLoading || !this.reactiveSelectedMedia) return

      this.downloadLoading = true

      try {
        const success = await this.downloadMediaFile(this.reactiveSelectedMedia)

        if (success) {
          // Show success notification
          this.$store.dispatch("system/addNotification", {
            type: "success",
            message: this.$t("media_explorer.panel.download_success"),
          })
        } else {
          // Show error notification
          this.$store.dispatch("system/addNotification", {
            type: "error",
            message: this.$t("media_explorer.panel.download_error"),
          })
        }
      } catch (error) {
        console.error("Download error:", error)
        this.$store.dispatch("system/addNotification", {
          type: "error",
          message: this.$t("media_explorer.panel.download_error"),
        })
      } finally {
        this.downloadLoading = false
      }
    },
  },
}
</script>

<style scoped>
.media-explorer-right-panel-item {
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.media-overview {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.media-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.media-section--description :deep(.form-field__textarea) {
  min-height: 2.75rem;
  max-height: 2.75rem;
  resize: none;
}

.media-section--open {
  gap: 0.25rem;
}

/* btn-base sets align-self: center, which centers the button in this flex column */
.media-section--open :deep(.btn) {
  align-self: flex-start;
}

.open-media-hint {
  font-size: 0.8125rem;
  color: var(--text-secondary);
}

/* Typographic identity comes from the shared .field-label utility class —
   only layout stays local here. */
.section-title {
  display: block;
  margin: 0;
}

.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tags-readonly {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.no-tags-message {
  font-size: 0.875rem;
  color: var(--text-secondary);
  font-style: italic;
}

.actions-container {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

/* In the row of the date field, centred on it */
.expiration-remove {
  align-self: center;
}

/* A date picked but not applied keeps its buttons once the focus has left:
   hidden, they would leave the new date looking saved */
.expiration-field.form-field--with-confirmation :deep(.form-field__actions) {
  opacity: 1;
}

/* Next to the edge of the screen the tooltip folds on the room left */
.expiration-remove :deep(.tooltip-content__text) {
  white-space: nowrap;
}
</style>
