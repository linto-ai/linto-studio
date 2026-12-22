<template>
  <!-- The root stays a component when hidden: the slot it fills would
  otherwise fall back to the actions of the other lists -->
  <div v-if="medias.length > 0 && !readonly" class="flex gap-small">
    <Button
      @click="restore"
      :label="$t('media_explorer.trash.restore')"
      size="sm"
      icon="arrow-counter-clockwise"
      variant="secondary" />
    <Button
      @click="showDeleteModal = true"
      :label="$t('media_explorer.trash.delete')"
      size="sm"
      intent="destructive"
      icon="trash"
      variant="secondary" />
    <ModalDeleteTrashedConversations
      v-model="showDeleteModal"
      :count="medias.length"
      @confirm="deletePermanently" />
  </div>
</template>

<script>
import ModalDeleteTrashedConversations from "@/components/ModalDeleteTrashedConversations.vue"

// Restores the selected medias of the trash, or deletes them for good
export default {
  name: "TrashSelectionActions",
  components: { ModalDeleteTrashedConversations },
  props: {
    // Selected medias
    medias: { type: Array, required: true },
    readonly: { type: Boolean, default: false },
  },
  data() {
    return {
      showDeleteModal: false,
    }
  },
  computed: {
    ids() {
      return this.medias.map((media) => media._id)
    },
  },
  methods: {
    restore() {
      this.$emit("restore", this.ids)
    },
    deletePermanently() {
      this.$emit("delete", this.ids)
    },
  },
}
</script>
