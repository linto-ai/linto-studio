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
    <BareModal
      v-if="isPickerOpen && folders"
      :value="true"
      :aria-label="title"
      size="lg"
      cancel-on-escape
      @input="isPickerOpen = false">
      <template #content>
        <FolderPicker
          :folders="folders"
          :folder-id="value"
          :loading="loading"
          :title="title"
          :confirm-label="confirmLabel"
          @select="select"
          @cancel="isPickerOpen = false" />
      </template>
    </BareModal>
    <FolderPickerModal
      v-else-if="isPickerOpen"
      :folder-id="value"
      :title="title"
      :confirm-label="confirmLabel"
      @select="select"
      @close="isPickerOpen = false" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import BareModal from "@/components/molecules/BareModal.vue"
import FolderPicker from "./FolderPicker.vue"
import FolderPickerModal from "./FolderPickerModal.vue"

// A form field holding a folder id (null = "Médias"), the size of a select:
// the folder, and "Parcourir…" to open the picker and change it.
export default {
  name: "FolderPickerField",
  components: { BareModal, FolderPicker, FolderPickerModal },
  props: {
    value: { type: String, default: null },
    // The items are spread over several folders: the field says so, and
    // value (null then) is only where the picker starts.
    mixed: { type: Boolean, default: false },
    title: { type: String, required: true },
    // (folderName) => label of the confirm button
    confirmLabel: { type: Function, required: true },
    readonly: { type: Boolean, default: false },
    // Folders of another organization than the current one: the field and
    // its picker read them instead of the folders store.
    folders: { type: Array, default: null },
    // Whether these folders are being loaded
    loading: { type: Boolean, default: false },
  },
  data() {
    return {
      isPickerOpen: false,
    }
  },
  computed: {
    ...mapGetters("folders", {
      getFolderById: "getFolderById",
      isLoadingFolders: "getLoading",
    }),
    isLoading() {
      if (this.folders) return this.loading
      return this.isLoadingFolders
    },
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
      const folder = this.findFolder(this.value)
      if (folder) return { icon: "folder", name: folder.name }
      if (this.isLoading) {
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
    findFolder(folderId) {
      if (this.folders) {
        return this.folders.find((folder) => folder._id === folderId)
      }
      return this.getFolderById(folderId)
    },
    openPicker() {
      this.isPickerOpen = true
    },
    select(folderId) {
      this.$emit("input", folderId)
      this.$emit("change", folderId)
      this.isPickerOpen = false
    },
  },
}
</script>
