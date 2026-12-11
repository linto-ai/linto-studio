<template>
  <div
    class="media-explorer-item-mobile"
    :class="{ selected: isSelected }"
    @contextmenu="toggleSelect"
    @click="openEditor">
    <!-- Delete modal -->
    <!-- First line : main infos -->
    <div class="media-explorer-item-mobile__main">
      <!-- Selection icon -->
      <span
        class="media-explorer-item-mobile__select"
        @click.stop="toggleSelect">
        <ph-icon
          :name="isSelected ? 'check-circle' : 'circle'"
          :weight="isSelected ? 'fill' : 'regular'"
          size="20"
          :color="isSelected ? 'var(--primary-color)' : 'var(--neutral-60)'" />
      </span>

      <!-- Media type icon -->
      <ph-icon
        :name="isFromSession ? 'microphone' : 'file-audio'"
        color="neutral" />

      <!-- Owner avatar -->
      <Tooltip :text="convOwner.fullName" position="bottom">
        <UserAvatar :user="convOwner" size="sm" />
      </Tooltip>

      <!-- Title & meta -->
      <div class="media-explorer-item-mobile__title">
        <span class="title">{{ title }}</span>
        <span class="meta">
          <TimeDuration v-if="duration" :duration="duration" />
          <span v-if="createdAt" class="date">{{ createdAt }}</span>
        </span>
      </div>

      <!-- Actions -->
      <PopoverList
        class="media-explorer-item-mobile__actions"
        :items="actionItems"
        @click="handleAction"
        trigger="click"
        position="bottom"
        overlay>
        <template #trigger="{ open }">
          <Button
            icon="dots-three-vertical"
            variant="secondary"
            size="md"
            class="icon-only" />
        </template>
      </PopoverList>

      <ModalDeleteConversations
        :visible="showDeleteModal"
        :medias="[media]"
        @close="showDeleteModal = false" />
    </div>

    <!-- Second line : tags -->
    <div
      v-if="media.tags && media.tags.length"
      class="media-explorer-item-mobile__tags">
      <MediaExplorerItemTags :media="media" :mobile-view="true" />
    </div>
  </div>
</template>

<script>
import { mapMutations } from "vuex"
import { mediaScopeMixin } from "@/mixins/mediaScope"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"

import MediaExplorerItemTags from "@/components/MediaExplorerItemTags.vue"
import TimeDuration from "@/components/atoms/TimeDuration.vue"
import Tooltip from "@/components/atoms/Tooltip.vue"
import Button from "@/components/atoms/Button.vue"
import UserAvatar from "@/components/atoms/UserAvatar.vue"
import PopoverList from "@/components/atoms/PopoverList.vue"
import { userName } from "@/tools/user/userName"

import ModalDeleteConversations from "@/components/ModalDeleteConversations.vue"

export default {
  mixins: [mediaScopeMixin, organizationStoreMixin],
  name: "MediaExplorerItemMobile",
  components: {
    UserAvatar,
    Tooltip,
    Button,
    PopoverList,
    TimeDuration,
    MediaExplorerItemTags,
    ModalDeleteConversations,
  },
  props: {
    media: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      showDeleteModal: false,
    }
  },
  computed: {
    ...mapOrgGetters({
      organizationUsers: { name: "members/users", fallback: [] },
      organizationAllUsers: { name: "members/allUsers", fallback: [] },
    }),
    title() {
      return this.media.title || this.media.name
    },
    duration() {
      if (this.media.metadata?.audio?.duration) {
        return this.media.metadata?.audio?.duration
      }
      return null
    },
    // The media's own organization (favorites mix several), the page's for
    // a media without it
    organizationId() {
      return (
        this.media.organization?.organizationId ??
        this.$route.params.organizationId
      )
    },
    convOwner() {
      if (this.media.sharedBy) {
        return {
          ...this.media.sharedBy,
          img: this.media.sharedBy.img,
          fullName: `${this.media.sharedBy.firstname} ${this.media.sharedBy.lastname}`,
        }
      }

      // Look up the owner in the M2M-augmented list first so an API key
      // (e.g. an automated transcription service) shows its real name and
      // avatar. Fall back to the members of the organization's detail: the
      // augmented list may not be loaded, or predate the member.
      const owner =
        this.organizationAllUsers.find((u) => u._id == this.media.owner) ??
        this.organizationUsers.find((u) => u._id == this.media.owner)
      if (owner) {
        return {
          fullName: userName(owner),
          img: owner.img,
        }
      }
      return {
        fullName: "Private user",
        img: null,
      }
    },
    createdAt() {
      const options = {
        year: "numeric",
        month: "short",
        day: "numeric",
      }
      const d = new Date(this.media?.created)
      return d.toLocaleDateString(undefined, options)
    },
    isFromSession() {
      return !!this.media?.type?.from_session_id
    },
    actionItems() {
      return [
        {
          id: "edit",
          name: this.$t("media_explorer.line.edit_transcription"),
          icon: "pencil",
        },
        {
          id: "subtitles",
          name: this.$t("media_explorer.line.edit_subtitles"),
          icon: "subtitles",
        },
        {
          id: "delete",
          name: this.$t("media_explorer.line.delete"),
          icon: "trash",
          color: "secondary",
        },
      ]
    },
    isSelected() {
      const findMedia = this.selectedMedias.find((m) => m._id == this.media._id)

      return findMedia
    },
  },
  watch: {
    isSelectAll(value) {},
  },
  methods: {
    toggleSelect() {
      this.toggleMediaSelection(this.media)
    },
    handleAction(item) {
      switch (item.id) {
        case "edit":
          this.handleEdit()
          break
        case "subtitles":
          this.handleSubtitles()
          break
        case "delete":
          this.handleDelete()
          break
      }
    },
    handleEdit() {
      this.$router.push({
        name: "conversations transcription",
        params: {
          conversationId: this.media._id,
          organizationId: this.organizationId,
        },
        query: this.searchValue ? { search: this.searchValue } : {},
      })
    },
    handleSubtitles() {
      this.$router.push({
        name: "conversations subtitles",
        params: {
          conversationId: this.media._id,
          organizationId: this.organizationId,
        },
        query: this.searchValue ? { search: this.searchValue } : {},
      })
    },
    handleDelete() {
      this.showDeleteModal = true
    },
    openEditor() {
      if (!this.selectedMedias.length) {
        this.handleAction({ id: "edit" })
      } else {
        this.toggleSelect()
      }
    },
  },
}
</script>

<style lang="scss">
.media-explorer-item-mobile {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  border: 1px solid var(--neutral-40);
  border-radius: 4px;
  background: var(--background-primary);
  margin: 0.25rem 0;

  &.selected {
    border-color: var(--primary-color);
  }

  &__main {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    //overflow: hidden;
    padding: 0.5rem;
    box-sizing: border-box;
  }

  &__select {
    flex-shrink: 0;
    display: flex;
    cursor: pointer;
    color: var(--neutral-60);

    &:hover {
      color: var(--primary-color);
    }
  }

  &__title {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    flex: 1;

    .title {
      font-weight: 600;
      font-size: 0.9rem;
      text-overflow: ellipsis;
      white-space: nowrap;
      overflow: hidden;
    }

    .meta {
      display: flex;
      gap: 0.5rem;
      font-size: 0.75rem;
      color: var(--neutral-60);

      .date {
        white-space: nowrap;
      }
    }
  }

  &__actions {
    flex-shrink: 0;
    margin-left: auto;
  }

  &__tags {
    width: 100%;
    padding: 0.25rem 0.5rem;
    opacity: 0.75;
    box-sizing: border-box;
    border-top: 1px solid var(--neutral-20);
    background-color: var(--primary-soft);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.25rem;
    flex-wrap: nowrap;
    overflow: hidden;

    .media-explorer-item-tags {
      display: flex;
      gap: 0.25rem;
      align-items: center;
      justify-content: flex-end;
      flex-wrap: nowrap;
      overflow: hidden;
    }

    .media-explorer-item-tags__tag {
      flex-shrink: 0;
    }
  }
}
</style>
