<template>
  <div
    class="media-explorer-item"
    :class="{ 'media-explorer-item--selected': isSelected }"
    @click="toggleSelection">
    <div class="media-explorer-item__content">
      <div class="media-explorer-item__left">
        <div class="media-explorer-item__controls">
          <Checkbox
            v-model="selectedMediaIdsModel"
            @click.native.stop
            :checkbox-value="media._id"
            class="media-explorer-item__checkbox" />
        </div>
        <ph-icon
          name="trash"
          color="neutral"
          class="media-explorer-item__type-icon" />

        <div
          class="media-explorer-item__main-content flex align-center flex1 gap-tiny">
          <div class="media-explorer-item__title flex flex1">
            <span class="media-explorer-item__title__link" :title="media.name">
              {{ media.name }}
            </span>
          </div>

          <div class="media-explorer-item__metadata">
            <span class="media-explorer-item__date">
              {{ $t("media_explorer.trash.trashed_on", { date: trashedOn }) }}
            </span>
            <span class="media-explorer-item__date">
              {{ $t("media_explorer.trash.deleted_on", { date: deletedOn }) }}
            </span>
          </div>
        </div>
      </div>

      <Button
        v-if="!isImpersonatingCurrentOrganization"
        :label="$t('media_explorer.trash.restore')"
        icon="arrow-counter-clockwise"
        size="sm"
        variant="secondary"
        :loading="restoring"
        @click.stop="restore" />
    </div>
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import { mediaScopeMixin } from "@/mixins/mediaScope"

import Checkbox from "@/components/atoms/Checkbox.vue"
import { formatDateLocale } from "@/tools/date/formatDate.js"

export default {
  mixins: [mediaScopeMixin],
  name: "MediaExplorerTrashItem",
  components: {
    Checkbox,
  },
  props: {
    media: {
      type: Object,
      required: true,
    },
    selectedMediaIds: {
      type: Array,
      default: () => [],
    },
  },
  data() {
    return {
      restoring: false,
    }
  },
  computed: {
    ...mapGetters("organizations", ["isImpersonatingCurrentOrganization"]),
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
    trashedOn() {
      return formatDateLocale(this.media.expiresAt)
    },
    deletedOn() {
      return formatDateLocale(this.media.trashExpiresAt)
    },
  },
  methods: {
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
    async restore() {
      this.restoring = true
      await this.restoreMedias([this.media._id])
      this.restoring = false
    },
  },
}
</script>
