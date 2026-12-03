<template>
  <div class="folder-picker__create">
    <span class="folder-picker__row-icon" aria-hidden="true">
      <PhIcon name="folder-plus" size="md" />
    </span>
    <FormInput
      v-model="name"
      :field="field"
      :save="saveFolder"
      class="flex1"
      input-full-width
      with-confirmation
      confirm-without-change
      focus
      @saving="$emit('saving', $event)"
      @on-confirm="$emit('created', createdFolder)"
      @on-cancel="$emit('cancel')" />
  </div>
</template>

<script>
import FormInput from "@/components/molecules/FormInput.vue"

// Name field of a new folder. Enter or the check button creates it, and
// FormInput waits for the request: the field stays open with the name if
// it fails. Escape or the cross cancels; FormInput keeps Escape from
// closing the modal while the field is open.
export default {
  name: "FolderPickerCreateRow",
  components: { FormInput },
  props: {
    // async (name) => the created folder, or null on failure
    createFolder: { type: Function, required: true },
  },
  data() {
    return {
      name: "",
      createdFolder: null,
      field: {
        placeholder: this.$t("folders.create_placeholder"),
        error: null,
        customParams: { "aria-label": this.$t("folders.create") },
      },
    }
  },
  methods: {
    async saveFolder(name) {
      const trimmedName = name.trim()
      if (!trimmedName) {
        this.field.error = this.$t("folders.name_required")
        return false
      }
      this.field.error = null
      this.createdFolder = await this.createFolder(trimmedName)
      return !!this.createdFolder
    },
  },
}
</script>
