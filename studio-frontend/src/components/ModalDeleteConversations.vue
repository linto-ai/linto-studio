<template>
  <Modal
    :value="visible"
    :title="title"
    size="sm"
    :withActionDelete="hasMedias"
    :withActionApply="!hasMedias"
    :textActionDelete="button_label"
    :textActionApply="button_label"
    @delete="onDelete"
    @cancel="$emit('cancel')"
    @close="$emit('close')">
    <p>{{ content }}</p>
  </Modal>
</template>
<script>
import { mediaScopeMixin } from "@/mixins/mediaScope"
import Modal from "@/components/molecules/Modal.vue"

export default {
  components: { Modal },
  mixins: [mediaScopeMixin],
  props: {
    medias: { type: Array, required: true },
    visible: { type: Boolean, required: true },
  },
  computed: {
    conversationsCount() {
      return this.medias.length
    },
    hasMedias() {
      return this.conversationsCount > 0
    },
    // Deleting from the trash is for good
    textsPath() {
      if (this.isTrashScope) return "conversation.delete_modal_trash"
      return "conversation.delete_modal_multiple"
    },
    title() {
      if (this.conversationsCount > 0) {
        return this.$i18n.tc(`${this.textsPath}.title`, this.conversationsCount)
      }

      return this.$i18n.t("conversation.delete_modal_multiple_empty.title")
    },
    content() {
      if (this.conversationsCount > 0) {
        return this.$i18n.tc(
          `${this.textsPath}.content`,
          this.conversationsCount,
        )
      }

      return this.$i18n.t("conversation.delete_modal_multiple_empty.content")
    },
    button_label() {
      if (this.conversationsCount > 0) {
        return this.$i18n.tc(
          `${this.textsPath}.button`,
          this.conversationsCount,
        )
      }

      return this.$i18n.t("conversation.delete_modal_multiple_empty.button")
    },
  },
  methods: {
    onDelete() {
      const ids = this.medias.map((media) => media._id)
      if (this.isTrashScope) {
        this.deleteMediasPermanently(ids)
      } else {
        this.deleteMedias(ids)
      }
      this.$emit("confirm")
    },
  },
}
</script>
