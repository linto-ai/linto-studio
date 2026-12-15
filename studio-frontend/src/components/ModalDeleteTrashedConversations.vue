<template>
  <Modal
    :value="value"
    :title="$tc('conversation.delete_modal_trash.title', count)"
    size="sm"
    withActionDelete
    :withActionApply="false"
    :textActionDelete="$tc('conversation.delete_modal_trash.button', count)"
    @input="$emit('input', $event)"
    @delete="$emit('confirm')">
    <p>{{ $tc("conversation.delete_modal_trash.content", count) }}</p>
  </Modal>
</template>

<script>
import Modal from "@/components/molecules/Modal.vue"

// Confirms deleting medias of the trash for good
export default {
  name: "ModalDeleteTrashedConversations",
  components: { Modal },
  props: {
    value: { type: Boolean, required: true },
    // Medias to delete
    count: { type: Number, required: true },
  },
}
</script>
