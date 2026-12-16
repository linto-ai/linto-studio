<template>
  <NotificationBanner variant="info" icon="info" align="start">
    {{ $t("media_explorer.trash.hint") }}
    <template #actions v-if="canEmpty">
      <Modal
        :title="$t('media_explorer.trash.empty_button')"
        size="sm"
        withActionDelete
        :withActionApply="false"
        :textActionDelete="$t('media_explorer.trash.empty_button')"
        @delete="$emit('empty')">
        <template #trigger="{ open }">
          <Button
            @click="open"
            :label="$t('media_explorer.trash.empty_button')"
            size="sm"
            intent="destructive"
            icon="trash"
            variant="secondary" />
        </template>
        <p>{{ $t("media_explorer.trash.empty_warning") }}</p>
      </Modal>
    </template>
  </NotificationBanner>
</template>

<script>
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import Modal from "@/components/molecules/Modal.vue"

// Tells that the medias of the trash can still be restored, and offers to
// empty it
export default {
  name: "TrashNotice",
  components: { NotificationBanner, Modal },
  props: {
    // The trash holds medias, and the user may delete them
    canEmpty: { type: Boolean, required: true },
  },
}
</script>
