<template>
  <div
    class="trash-media-item flex align-center gap-small"
    :class="{ 'trash-media-item--selected': isSelected }"
    @click="toggleSelection">
    <Checkbox
      v-model="selectedMediaIdsModel"
      @click.native.stop
      :checkbox-value="media._id" />
    <ph-icon name="file-audio" color="neutral" />
    <span class="trash-media-item__title text-cut flex1" :title="media.name">
      {{ media.name }}
    </span>
    <span v-if="duration" class="trash-media-item__chip">
      <TimeDuration :duration="duration" />
    </span>
    <time class="trash-media-item__chip" :datetime="media.created">
      {{ createdOn }}
    </time>
    <i18n
      path="media_explorer.trash.deleted_on"
      tag="span"
      class="trash-media-item__chip">
      <template #date>
        <time :datetime="media.trashExpiresAt">{{ deletedOn }}</time>
      </template>
    </i18n>
    <PopoverList
      v-if="!readonly"
      :items="actionsItems"
      :close-on-item-click="true"
      @click.native.stop
      @click="handleActionClick">
      <template #trigger>
        <Button
          variant="transparent"
          size="sm"
          icon="dots-three-outline-vertical" />
      </template>
    </PopoverList>
    <ModalDeleteTrashedConversations
      v-model="showDeleteModal"
      :count="1"
      @confirm="$emit('delete', [media._id])" />
  </div>
</template>

<script>
import ModalDeleteTrashedConversations from "@/components/ModalDeleteTrashedConversations.vue"
import { formatShortDate } from "@/tools/date/formatShortDate"

// A media of the trash: it is neither opened nor moved, only restored or
// deleted for good
export default {
  name: "TrashMediaItem",
  components: { ModalDeleteTrashedConversations },
  props: {
    media: { type: Object, required: true },
    selectedMediaIds: { type: Array, required: true },
    readonly: { type: Boolean, default: false },
  },
  data() {
    return {
      showDeleteModal: false,
    }
  },
  computed: {
    isSelected() {
      return this.selectedMediaIds.includes(this.media._id)
    },
    selectedMediaIdsModel: {
      get() {
        return this.selectedMediaIds
      },
      set(ids) {
        this.$emit("update:selectedMediaIds", ids)
      },
    },
    duration() {
      return this.media.metadata?.audio?.duration ?? null
    },
    createdOn() {
      return formatShortDate(this.media.created, this.$i18n.locale)
    },
    deletedOn() {
      return formatShortDate(this.media.trashExpiresAt, this.$i18n.locale)
    },
    actionsItems() {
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
  },
  methods: {
    toggleSelection() {
      this.selectedMediaIdsModel = this.isSelected
        ? this.selectedMediaIds.filter((id) => id !== this.media._id)
        : [...this.selectedMediaIds, this.media._id]
    },
    handleActionClick(action) {
      switch (action.id) {
        case "restore":
          this.$emit("restore", [this.media._id])
          break
        case "delete":
          this.showDeleteModal = true
          break
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.trash-media-item {
  margin: var(--xs-gap) 0;
  padding: var(--sm-gap);
  border: var(--border-block);
  border-radius: var(--border-radius-sm);
  background-color: var(--background-primary);

  &:hover {
    border-color: var(--neutral-30);
    background-color: var(--neutral-10);
  }

  &--selected {
    border-color: var(--primary-color);
  }
}

.trash-media-item__title {
  font-weight: 500;
  color: var(--text-primary);
}

.trash-media-item__chip {
  font-size: var(--text-xs);
  padding: 0 var(--xs-gap);
  background-color: var(--neutral-10);
  border: var(--border-block);
  border-radius: var(--border-radius-sm);
  color: var(--text-secondary);
  white-space: nowrap;
}
</style>
