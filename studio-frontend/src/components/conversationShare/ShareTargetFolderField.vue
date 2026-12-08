<template>
  <div class="folder-picker-field">
    <button
      type="button"
      class="folder-picker-field__control"
      aria-haspopup="dialog"
      :disabled="loading"
      @click="isPickerOpen = true">
      <span
        class="folder-picker-field__icon"
        :class="{ 'folder-picker-field__icon--loading': loading }"
        aria-hidden="true">
        <PhIcon :name="shown.icon" size="md" />
      </span>
      <span class="folder-picker-field__name">{{ shown.name }}</span>
      <span class="folder-picker-field__browse">
        {{ $t("folders.picker.browse") }}
      </span>
    </button>
    <BareModal
      v-if="isPickerOpen"
      :value="true"
      :aria-label="title"
      size="lg"
      cancel-on-escape
      @input="isPickerOpen = false">
      <template #content>
        <FolderPicker
          :folders="folders"
          :folder-id="value"
          :title="title"
          :confirm-label="confirmLabel"
          @select="select"
          @cancel="isPickerOpen = false" />
      </template>
    </BareModal>
  </div>
</template>

<script>
import BareModal from "@/components/molecules/BareModal.vue"
import FolderPicker from "@/components/folderPicker/FolderPicker.vue"

// FolderPickerField for an organization other than the current one: the
// folders come from the parent instead of the folders store.
export default {
  name: "ShareTargetFolderField",
  components: { BareModal, FolderPicker },
  props: {
    // Folder id, null = "Médias"
    value: { type: String, default: null },
    folders: { type: Array, required: true },
    loading: { type: Boolean, default: false },
    title: { type: String, required: true },
    // (folderName) => label of the confirm button
    confirmLabel: { type: Function, required: true },
  },
  data() {
    return { isPickerOpen: false }
  },
  computed: {
    shown() {
      if (this.loading) {
        return { icon: "circle-notch", name: this.$t("common.loading") }
      }
      const folder = this.folders.find((f) => f._id === this.value)
      if (folder) return { icon: "folder", name: folder.name }
      return { icon: "tray", name: this.$t("folders.uncategorized") }
    },
  },
  methods: {
    select(folderId) {
      this.isPickerOpen = false
      this.$emit("input", folderId)
    },
  },
}
</script>
