<template>
  <div
    class="media-explorer-item"
    :draggable="isAvailable"
    @dragstart="onDragStart"
    @dragend="isDragging = false"
    @click="toggleSelection"
    :class="{
      'media-explorer-item--dragging': isDragging,
      'media-explorer-item--selected': isSelected,
      'media-explorer-item--favorite': isFavorite,
      'media-explorer-item--done':
        status === 'done' && filterStatus === 'processing',
      'media-explorer-item--error':
        status === 'error' && filterStatus === 'processing',
      'media-explorer-item--processing': status != 'done' && status != 'error',
      'media-explorer-item--moved-out': media._movedOut,
    }">
    <!-- Main content layout -->
    <div class="media-explorer-item__content">
      <!-- Left section: Controls + Info -->
      <div class="media-explorer-item__left">
        <!-- Favorite & Checkbox group -->
        <div class="media-explorer-item__controls">
          <Checkbox
            v-model="selectedMediaIdsModel"
            @click.native.stop
            :checkbox-value="media._id"
            class="media-explorer-item__checkbox" />
        </div>
        <FavoriteStar
          v-if="!isImpersonating && !isTrashScope"
          :value="isFavorite"
          :title="$t('media_explorer.favorite')"
          @input="toggleFavorite" />
        <!-- Media type icon -->
        <Tooltip
          :text="
            isFromSession
              ? $t('media_explorer.source.live')
              : $t('media_explorer.source.media')
          "
          position="bottom">
          <ph-icon
            :name="isFromSession ? 'microphone' : 'file-audio'"
            color="neutral"
            class="media-explorer-item__type-icon" />
        </Tooltip>

        <!-- <span
          class="media-explorer-item__percentage"
          v-if="status !== 'done' && status !== 'error'">
          {{ progressDisplay }}
        </span> -->

        <Tooltip
          v-if="status === 'error'"
          :text="$t('media_explorer.processing_error_message')"
          position="bottom">
          <ph-icon
            name="warning"
            v-if="status === 'error'"
            color="tertiary"
            :title="$t('media_explorer.processing_error_message')" />
        </Tooltip>

        <!-- Owner avatar -->
        <Tooltip :text="convOwner.fullName" position="bottom">
          <UserAvatar
            :user="convOwner"
            size="sm"
            class="media-explorer-item__owner" />
        </Tooltip>

        <MediaExplorerChipStatus
          v-if="status !== 'done' && status !== 'error'"
          :status="status"
          :progress="progress" />

        <!-- Main content area with title and metadata -->
        <div
          class="media-explorer-item__main-content flex align-center flex1 gap-tiny">
          <!-- Media title -->
          <div class="media-explorer-item__title flex flex1">
            <component
              class="media-explorer-item__title__link"
              :title="title"
              @click.native.prevent="(e) => e.stopPropagation()"
              :to="{
                name: 'conversations transcription',
                params: {
                  conversationId: reactiveMedia._id,
                  organizationId: linkOrganizationId,
                },
                query: searchValue ? { search: searchValue } : {},
              }"
              :aria-disabled="!isAvailable"
              :is="isAvailable ? 'router-link' : 'span'">
              {{ title }}
            </component>
          </div>

          <!-- Media metadata -->
          <div class="media-explorer-item__metadata">
            <span v-if="duration" class="media-explorer-item__duration">
              <TimeDuration :duration="duration" />
            </span>
            <span v-if="createdAt" class="media-explorer-item__date">
              {{ createdAt }}
            </span>
            <span v-if="isTrashScope" class="media-explorer-item__date">
              {{
                $t("media_explorer.trash.deleted_on", {
                  date: trashExpirationDate,
                })
              }}
            </span>
            <SecurityLevelIndicator
              v-if="enableSecurityLevel"
              :level="securityLevel"
              class="media-explorer-item__security-level" />
          </div>
        </div>
      </div>

      <!-- Right section: Tags (desktop only) -->

      <MediaExplorerItemTags
        class="media-explorer-item__tags media-explorer-item__tags--right"
        :media="reactiveMedia"
        :max-visible="maxVisibleTags"
        :mobile-view="false" />

      <!-- Actions menu using PopoverList -->
      <PopoverList
        v-if="actionsItems.length > 0"
        :items="actionsItems"
        :close-on-item-click="true"
        class="media-explorer-item__actions"
        @click="handleActionClick">
        <template #trigger="{ open }">
          <Button
            class="media-explorer-item__actions-trigger"
            variant="transparent"
            size="sm"
            icon="dots-three-outline-vertical" />
        </template>
      </PopoverList>

      <progress
        v-if="status !== 'done' && status !== 'error'"
        class="media-explorer-item__progress"
        :value="progress"
        max="100"></progress>
    </div>
    <MediaExplorerItemTags
      class="media-explorer-item__tags media-explorer-item__tags--bottom"
      :media="reactiveMedia"
      :max-visible="maxVisibleTags"
      :mobile-view="false" />
    <!-- Delete modal -->
    <ModalDeleteConversations
      v-if="showDeleteModal"
      :visible="showDeleteModal"
      :medias="[reactiveMedia]"
      @close="showDeleteModal = false" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import { mediaScopeMixin } from "@/mixins/mediaScope"
import { mediaProgressMixin } from "@/mixins/mediaProgress"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"

import MediaExplorerItemTags from "@/components/MediaExplorerItemTags.vue"
import ModalDeleteConversations from "@/components/ModalDeleteConversations.vue"
import TimeDuration from "@/components/atoms/TimeDuration.vue"
import PopoverList from "@/components/atoms/PopoverList.vue"
import Checkbox from "@/components/atoms/Checkbox.vue"
import FavoriteStar from "@/components/atoms/FavoriteStar.vue"

import { getEnv } from "@/tools/getEnv"
import { userName } from "@/tools/user/userName"
import { formatShortDate } from "@/tools/date/formatShortDate"
import UserAvatar from "@/components/atoms/UserAvatar.vue"

import MediaExplorerChipStatus from "./MediaExplorerChipStatus.vue"
import SecurityLevelIndicator from "@/components/SecurityLevelIndicator.vue"

export default {
  mixins: [mediaScopeMixin, mediaProgressMixin, organizationStoreMixin],
  name: "MediaExplorerItem",
  components: {
    TimeDuration,
    MediaExplorerItemTags,
    ModalDeleteConversations,
    PopoverList,
    MediaExplorerChipStatus,
    SecurityLevelIndicator,
    Checkbox,
    FavoriteStar,
    UserAvatar,
  },
  props: {
    media: {
      type: Object,
      required: true,
    },
    maxVisibleTags: {
      type: Number,
      default: 2,
    },
    mobileView: {
      type: Boolean,
      default: false,
    },
    selectedMediaIds: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      showDeleteModal: false,
      isDragging: false,
      duplicateLoading: false,
    }
  },
  computed: {
    ...mapOrgGetters({
      organizationUsers: { name: "members/users", fallback: [] },
      organizationAllUsers: { name: "members/allUsers", fallback: [] },
    }),
    ...mapGetters("organizations", ["isImpersonating"]),

    enableSecurityLevel() {
      return getEnv("VUE_APP_ENABLE_SECURITY_LEVEL") === "true"
    },
    reactiveMedia() {
      return this.media
    },
    isSelected() {
      return this.selectedMediaIds.includes(this.media._id)
    },
    selectedMediaIdsModel: {
      get() {
        return this.selectedMediaIds
      },
      set(newIds) {
        this.$emit("update:selectedMediaIds", newIds)
      },
    },
    filterStatus() {
      return this.$store.getters[`${this.storeScope}/getFilterStatus`]
    },
    // Still processing or in the trash, a media is neither opened nor moved
    isAvailable() {
      return this.status === "done" && !this.isTrashScope
    },
    trashExpirationDate() {
      return formatShortDate(this.media.trashExpiresAt, this.$i18n.locale)
    },
    // A media only leaves the trash restored, or deleted for good
    trashActionsItems() {
      if (this.isImpersonating) return []

      return [
        {
          id: "restore",
          name: this.$t("media_explorer.trash.restore"),
          icon: "arrow-counter-clockwise",
          color: "primary",
        },
        {
          id: "delete",
          name: this.$t("media_explorer.trash.delete"),
          icon: "trash",
          color: "tertiary",
        },
      ]
    },

    actionsItems() {
      if (this.isTrashScope) return this.trashActionsItems

      const detailsItem = {
        id: "details",
        name: this.$t("media_explorer.line.details"),
        icon: "info",
        color: "primary",
      }

      const transcriptionItem = {
        id: "edit",
        name: this.$t("media_explorer.line.edit_transcription"),
        icon: "pencil",
        color: "primary",
        to: {
          name: "conversations transcription",
          params: {
            conversationId: this.reactiveMedia._id,
            organizationId: this.linkOrganizationId,
          },
          query: this.searchValue ? { search: this.searchValue } : {},
        },
        disabled: this.status !== "done",
      }

      if (this.isImpersonating) {
        return [detailsItem, transcriptionItem]
      }

      return [
        detailsItem,
        transcriptionItem,
        {
          id: "subtitles",
          name: this.$t("media_explorer.line.edit_subtitles"),
          icon: "closed-captioning",
          color: "primary",
          to: {
            name: "conversations subtitles",
            params: {
              conversationId: this.reactiveMedia._id,
              organizationId: this.linkOrganizationId,
            },
            query: this.searchValue ? { search: this.searchValue } : {},
          },
          disabled: this.status !== "done",
        },
        {
          id: "share",
          name: this.$t("share_menu.button"),
          icon: "share-network",
          color: "primary",
        },
        {
          id: "duplicate",
          name: this.$t("media_explorer.line.duplicate"),
          icon: "copy",
          color: "primary",
          disabled: this.status !== "done",
        },
        {
          id: "delete",
          name: this.$t("media_explorer.line.delete"),
          icon: "trash",
          color: "tertiary",
        },
      ]
    },
    title() {
      return this.media.name
    },
    duration() {
      if (this.media.metadata?.audio?.duration) {
        return this.media.metadata?.audio?.duration
      } else {
        return null
      }
    },
    // The media's own organization (favorites mix several), the page's for
    // a media without it
    organizationId() {
      return (
        this.media.organization?.organizationId ??
        this.$route.params.organizationId
      )
    },
    // Members of the page's organization, whose module is loaded
    pageOrganizationUsers() {
      return createOrganizationStoreAccessor(
        this.$store,
        this.$route.params.organizationId,
      ).get("members/users", [])
    },
    // A media opens under its organization when the user belongs to it;
    // one shared from another organization opens under the page's (the
    // guard sends an organization the user is not in to the default one)
    linkOrganizationId() {
      return this.$store.getters["organizations/isInOrganization"](
        this.organizationId,
      )
        ? this.organizationId
        : this.$route.params.organizationId
    },
    convOwner() {
      if (this.media.sharedBy) {
        return {
          ...this.media.sharedBy,
          img: this.media.sharedBy.img
            ? this.media.sharedBy.img
            : "/pictures/default.jpg",
          fullName: `${this.media.sharedBy.firstname} ${this.media.sharedBy.lastname}`,
        }
      }

      // Look up the owner in the M2M-augmented list first so an API key
      // (used by automated services like meeting recorders) shows its real
      // name and avatar. Fall back to the members of the organization's
      // detail: the augmented list may not be loaded, or predate the member.
      // Last, the page organization's members: in favorites, the media's
      // organization may not be loaded yet, and its owner is often a member
      // of both.
      const owner =
        this.organizationAllUsers.find((u) => u._id == this.media.owner) ??
        this.organizationUsers.find((u) => u._id == this.media.owner) ??
        this.pageOrganizationUsers.find((u) => u._id == this.media.owner)
      if (owner) {
        return {
          fullName: userName(owner),
          img: owner.img ? owner.img : null,
        }
      } else {
        return {
          fullName: "Private user",
          img: "/pictures/default.jpg",
        }
      }
    },
    createdAt() {
      const options = {
        year: "numeric",
        month: "short",
        day: "numeric",
      }
      const d = new Date(this.reactiveMedia?.created)
      return d.toLocaleDateString(undefined, options)
    },
    securityLevel() {
      return this.reactiveMedia?.securityLevel || null
    },
    isFavorite() {
      return this.$store.getters["user/isFavoriteConversation"](
        this.reactiveMedia._id,
      )
    },
    isFromSession() {
      return !!this.media?.type?.from_session_id
    },
  },
  methods: {
    toggleFavorite() {
      this.$store.dispatch(
        "user/toggleFavoriteConversation",
        this.reactiveMedia._id,
      )
    },

    toggleSelection() {
      if (this.isSelected) {
        const remaining = this.selectedMediaIds.filter(
          (id) => id !== this.media._id,
        )
        this.$emit("update:selectedMediaIds", remaining)
      } else {
        this.$emit("update:selectedMediaIds", [
          ...this.selectedMediaIds,
          this.media._id,
        ])
      }
    },

    handleActionClick(action) {
      switch (action.id) {
        case "details":
          this.$emit("details", this.media._id)
          break
        case "share":
          this.$emit("share", this.media._id)
          break
        case "duplicate":
          this.handleDuplicate()
          break
        case "restore":
          this.restoreMedias([this.media._id])
          break
        case "delete":
          this.handleDelete()
          break
      }
    },

    async handleDuplicate() {
      if (this.duplicateLoading) return
      this.duplicateLoading = true
      try {
        const success = await this.duplicateConversation(this.media._id)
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

    handleDelete() {
      this.showDeleteModal = true
    },

    onDragStart(e) {
      if (!this.isAvailable) return
      this.isDragging = true
      this.$el.style.opacity = "0.3"
      requestAnimationFrame(() => {
        this.$el.style.opacity = ""
      })

      const ids =
        this.isSelected && this.selectedMediaIds.length > 1
          ? this.selectedMediaIds
          : [this.media._id]
      e.dataTransfer.setData("conversationIds", JSON.stringify(ids))
      e.dataTransfer.effectAllowed = "move"
    },
  },
}
</script>

<style lang="scss">
// ===== MAIN CONTAINER =====
.media-explorer-item {
  position: relative;
  display: flex;
  flex-direction: column;
  margin: 0.1rem;
  padding: 0.5rem;
  border: 1px solid var(--neutral-20);
  border-radius: 4px;
  transition: all 0.1s ease-in-out;
  background-color: var(--background-primary);

  &:hover {
    border-color: var(--neutral-30);
    background-color: var(--neutral-10);
  }

  &--dragging {
    opacity: 0.4;
  }

  &--selected {
    border-color: var(--primary-color);
  }

  &--favorite {
    //border-left: 3px solid var(--primary-color);
  }

  &--done {
    background-color: var(--primary-soft);
  }

  &--moved-out {
    opacity: 0.45;
  }
}

// ===== CONTENT LAYOUT =====
.media-explorer-item__content {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  min-width: 0; // Allow shrinking
  overflow: hidden; // Prevent horizontal overflow
}

.media-explorer-item__left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
  min-width: 350px; // Allow shrinking
  overflow: hidden; // Prevent horizontal overflow
}

// ===== CONTROLS GROUP =====
.media-explorer-item__controls {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0.375rem 0.75rem;
  // border: 1px solid var(--neutral-40);
  // border-radius: 4px;
  // background-color: var(--neutral-10);
  flex-shrink: 0;
}

.media-explorer-item__checkbox {
  cursor: pointer;
}

// ===== MEDIA INFO ELEMENTS =====
.media-explorer-item__type-icon {
  flex-shrink: 0;
}

.media-explorer-item__percentage {
  padding: 0.1rem 0.25rem;
  // background-color: var(--primary-soft);
  color: var(--text-secondary);
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  // padding: 0.25em 0.5em;
  box-sizing: border-box;
  // height: 19px;
  // border: var(--border-button);
  font-weight: bold;
  font-size: 14px;
  width: 2rem;
  //border: 1px solid var(--neutral-40);
}

.media-explorer-item__progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 2px;
  right: 0;
  background: transparent;
  border: none;
  width: 100%;

  &::-webkit-progress-bar {
    background: transparent;
    width: 100%;
  }
}

.media-explorer-item__owner {
  flex-shrink: 0;
}

.media-explorer-item__title {
  font-weight: 600;
  color: var(--text-primary);
  gap: 0.35rem;
  align-items: center;
  // white-space: nowrap;
  // overflow: hidden;
  // text-overflow: ellipsis;

  .media-explorer-item__title__link {
    display: inline !important;
    text-decoration: none;
    color: inherit;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;

    &[aria-disabled] {
      pointer-events: none;
    }
  }

  & a:hover {
    text-decoration: underline;
  }
}

.media-explorer-item__metadata {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.media-explorer-item__duration,
.media-explorer-item__date {
  font-size: 0.75rem;
  padding: 0.1rem 0.25rem;
  background-color: var(--neutral-10);
  border: 1px solid var(--neutral-20);
  border-radius: 4px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.media-explorer-item__security-level {
  flex-shrink: 0;
}

// ===== ACTIONS =====
.media-explorer-item__actions {
  flex-shrink: 0;
  margin-left: 0.5rem;
  padding-left: 0.5rem;
}

// ===== TAGS SECTION =====
.media-explorer-item__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  align-items: center;
  overflow: hidden; // Prevent horizontal overflow
}

.media-explorer-item__tags--bottom {
  display: none;
}

@container medias-list (width < 800px) {
  .media-explorer-item__tags--right {
    display: none;
  }

  .media-explorer-item__tags--bottom {
    display: flex;
  }
}
</style>
