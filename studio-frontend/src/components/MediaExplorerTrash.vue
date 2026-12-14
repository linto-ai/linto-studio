<template>
  <MediaExplorer
    :medias="medias"
    :loading="loading"
    :loadingNextPage="loadingNextPage"
    :withRightPanel="false"
    @load-more="$emit('load-more')">
    <template #before>
      <TrashNotice :canEmpty="canEmpty" @empty="emptyTrash" />
    </template>
    <template #selection-actions="{ selectedMedias }">
      <TrashSelectionActions
        :medias="selectedMedias"
        :readonly="isImpersonating"
        @restore="restoreMedias"
        @delete="deleteMediasPermanently" />
    </template>
    <template #item="{ media, index, selectedMediaIds, setSelectedMediaIds }">
      <TrashMediaItem
        :key="`trash-media-item-${media._id}-${index}`"
        :media="media"
        :selectedMediaIds="selectedMediaIds"
        :readonly="isImpersonating"
        @update:selectedMediaIds="setSelectedMediaIds"
        @restore="restoreMedias"
        @delete="deleteMediasPermanently" />
    </template>
    <template #empty>
      <p class="media-explorer-trash__empty">
        {{ $t("media_explorer.trash.empty") }}
      </p>
    </template>
  </MediaExplorer>
</template>

<script>
import { mapGetters } from "vuex"

import MediaExplorer from "@/components/MediaExplorer.vue"
import TrashNotice from "@/components/TrashNotice.vue"
import TrashSelectionActions from "@/components/TrashSelectionActions.vue"
import TrashMediaItem from "@/components/TrashMediaItem.vue"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

// The explorer of the trash of an organization. The page loads the medias;
// this component restores them, or deletes them for good.
export default {
  name: "MediaExplorerTrash",
  components: {
    MediaExplorer,
    TrashNotice,
    TrashSelectionActions,
    TrashMediaItem,
  },
  props: {
    organizationId: { type: String, required: true },
    medias: { type: Array, required: true },
    loading: { type: Boolean, required: true },
    loadingNextPage: { type: Boolean, default: false },
  },
  computed: {
    ...mapGetters("organizations", ["isImpersonating"]),
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    // The whole trash, whatever the search shows
    trashCount() {
      return this.org.get("media/trash/statusCount", 0)
    },
    canEmpty() {
      return (
        !this.isImpersonating && (this.trashCount > 0 || this.medias.length > 0)
      )
    },
  },
  methods: {
    restoreMedias(ids) {
      return this.org.dispatch("media/trash/restoreMedias", { ids })
    },
    deleteMediasPermanently(ids) {
      return this.org.dispatch("media/trash/deleteMediasPermanently", { ids })
    },
    emptyTrash() {
      return this.org.dispatch("media/trash/emptyTrash")
    },
  },
}
</script>

<style lang="scss" scoped>
.media-explorer-trash__empty {
  margin: 0;
  color: var(--text-secondary);
}
</style>
