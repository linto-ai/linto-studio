<template>
  <div class="folder-picker-field">
    <!-- The whole box opens the picker; read-only, it only shows the folder. -->
    <component
      :is="readonly ? 'div' : 'button'"
      class="folder-picker-field__control"
      :type="readonly ? null : 'button'"
      :aria-haspopup="readonly ? null : 'dialog'"
      v-on="readonly ? {} : { click: openPicker }">
      <span
        class="folder-picker-field__icon"
        :class="{ 'folder-picker-field__icon--loading': shown.isLoading }"
        aria-hidden="true">
        <PhIcon :name="shown.icon" size="md" />
      </span>
      <span class="folder-picker-field__name">{{ shown.name }}</span>
      <span v-if="!readonly" class="folder-picker-field__browse">
        {{ $t("folders.picker.browse") }}
      </span>
    </component>
    <FolderPickerModal
      v-if="isPickerOpen"
      :organization-id="organizationId"
      :folder-id="value"
      :title="title"
      :confirm-label="confirmLabel"
      @select="select"
      @close="isPickerOpen = false" />
  </div>
</template>

<script>
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import FolderPickerModal from "./FolderPickerModal.vue"

// A form field holding a folder id (null = "Médias"), the size of a select:
// the folder, and "Parcourir…" to open the picker and change it. The folders
// are those of the given organization, the items' one.
export default {
  name: "FolderPickerField",
  components: { FolderPickerModal },
  props: {
    organizationId: { type: String, required: true },
    value: { type: String, default: null },
    // The items are spread over several folders: the field says so, and
    // value (null then) is only where the picker starts.
    mixed: { type: Boolean, default: false },
    title: { type: String, required: true },
    // (folderName) => label of the confirm button
    confirmLabel: { type: Function, required: true },
    readonly: { type: Boolean, default: false },
  },
  data() {
    return {
      isPickerOpen: false,
    }
  },
  computed: {
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    ...mapOrgGetters({
      isLoadingFolders: { name: "folders/getLoading", fallback: false },
    }),
    // What the field shows: several folders, "Médias" (null), the folder,
    // a spinner while the folders load, or a folder not found (deleted, or
    // private and not shared with the user).
    shown() {
      if (this.mixed) {
        return {
          icon: "folders",
          name: this.$t("folders.picker.several_folders"),
        }
      }
      if (this.value === null) {
        return {
          icon: "tray",
          name: this.$t("folders.uncategorized"),
        }
      }
      const folder = this.org.get("folders/getFolderById")?.(this.value)
      if (folder) return { icon: "folder", name: folder.name }
      if (this.isLoadingFolders) {
        return {
          icon: "circle-notch",
          name: this.$t("common.loading"),
          isLoading: true,
        }
      }
      return {
        icon: "question",
        name: this.$t("folders.picker.unknown_folder"),
      }
    },
  },
  methods: {
    openPicker() {
      this.isPickerOpen = true
    },
    select(folderId) {
      this.$emit("input", folderId)
      this.$emit("change", folderId)
    },
  },
}
</script>
