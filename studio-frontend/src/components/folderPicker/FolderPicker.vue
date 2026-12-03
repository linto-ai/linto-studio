<template>
  <div class="folder-picker">
    <header class="folder-picker__header">
      <h2 class="folder-picker__title">
        {{ title }}
      </h2>
      <Button
        type="button"
        variant="text"
        icon="x"
        size="sm"
        :inert="isSavingFolder || null"
        :aria-label="$t('modal.close')"
        @click="$emit('cancel')" />
    </header>

    <div class="folder-picker__body">
      <FolderPickerQuickAccess
        :inert="isSavingFolder || null"
        :sections="quickAccessSections"
        @navigate="navigate" />
      <Loading v-if="isWaitingForFolders" block />
      <FolderPickerBrowser
        v-else
        ref="browser"
        :folders="folders"
        :browsing-id="browsedFolderId"
        :is-creating-folder="isCreatingFolder"
        :is-saving-folder="isSavingFolder"
        :create-folder="createFolderHere"
        @navigate="navigate"
        @saving="isSavingFolder = $event"
        @folder-created="showCreatedFolder"
        @cancel-create-folder="cancelCreateFolder" />
    </div>
    <p class="folder-picker__status" aria-live="polite">{{ browsedName }}</p>

    <footer class="folder-picker__footer" :inert="isSavingFolder || null">
      <Button
        v-if="canCreateFolderHere && !isCreatingFolder"
        ref="createButton"
        type="button"
        variant="secondary"
        icon="folder-plus"
        :label="$t('folders.create')"
        @click="isCreatingFolder = true" />
      <span class="flex1"></span>
      <Button
        type="button"
        variant="secondary"
        :label="$t('modal.cancel')"
        @click="$emit('cancel')" />
      <Button
        type="button"
        variant="primary"
        :label="confirmButtonLabel"
        :disabled="isWaitingForFolders || isAllFolders"
        @click="$emit('select', browsedFolderId)" />
    </footer>
  </div>
</template>

<script>
import { ALL_FOLDERS } from "@/const/folderPicker.js"
import { formatFolderLocation } from "@/tools/folders/formatFolderLocation.js"
import FolderPickerQuickAccess from "./FolderPickerQuickAccess.vue"
import FolderPickerBrowser from "./FolderPickerBrowser.vue"

// The folder picker without its dialog shell: it gets everything through
// props, so it can be shown on any page. The folder confirmed is the one
// being browsed, even if unchanged: the parent decides what that means.
// Above every folder stands the "Dossiers" level (ALL_FOLDERS), which lists
// "Médias" (null) and the top-level folders; it cannot be confirmed.
export default {
  name: "FolderPicker",
  components: { FolderPickerQuickAccess, FolderPickerBrowser },
  props: {
    // Flat list of the organization's folders
    folders: { type: Array, required: true },
    // The item's folder (null = "Médias"): browsing starts there, or on the
    // "Dossiers" level for "Médias", which holds no folder to show.
    folderId: { type: String, default: null },
    // The folders are being (re)loaded: no creation meanwhile, since the
    // reload would drop a folder created before it ends.
    loading: { type: Boolean, default: false },
    title: { type: String, required: true },
    // (folderName) => label of the confirm button
    confirmLabel: { type: Function, required: true },
    recentFolderIds: { type: Array, default: () => [] },
    // (folder|null) => whether a sub-folder may be created in it
    canCreateFolderIn: { type: Function, default: () => false },
    // async ({ name, parentId }) => the created folder, or null on failure
    createFolder: { type: Function, default: null },
  },
  data() {
    return {
      browsingId: this.folderId ?? ALL_FOLDERS,
      isCreatingFolder: false,
      isSavingFolder: false,
    }
  },
  computed: {
    browsedFolder() {
      return this.folders.find((folder) => folder._id === this.browsingId)
    },
    // A folder missing from the list (deleted, not loaded, not visible)
    // stands for the "Dossiers" level: what is confirmed is what is shown.
    browsedFolderId() {
      if (this.browsingId === null) return null
      return this.browsedFolder?._id ?? ALL_FOLDERS
    },
    isAllFolders() {
      return this.browsedFolderId === ALL_FOLDERS
    },
    // Nothing to show yet: a spinner rather than an empty root.
    isWaitingForFolders() {
      return this.loading && this.folders.length === 0
    },
    browsedName() {
      if (this.isAllFolders) return this.$t("folders.picker.all_folders")
      return this.browsedFolder?.name ?? this.$t("folders.uncategorized")
    },
    confirmButtonLabel() {
      if (this.isAllFolders) return this.$t("folders.picker.choose_hint")
      return this.confirmLabel(this.browsedName)
    },
    // "Médias" holds no folder; on the "Dossiers" level the new folder is a
    // top-level one (canCreateFolderIn gets no folder).
    canCreateFolderHere() {
      return (
        !!this.createFolder &&
        !this.loading &&
        this.browsedFolderId !== null &&
        this.canCreateFolderIn(this.browsedFolder)
      )
    },
    quickAccessSections() {
      const allFolders = {
        key: "all",
        entries: [
          {
            folderId: ALL_FOLDERS,
            name: this.$t("folders.picker.all_folders"),
            icon: "folders",
          },
        ],
      }
      if (!this.recentFolders.length) return [allFolders]
      const recent = {
        key: "recent",
        title: this.$t("folders.picker.recent"),
        entries: this.recentFolders.map((folder) => ({
          folderId: folder._id,
          name: folder.name,
          path: formatFolderLocation(
            this.folders,
            folder,
            this.$t("folders.picker.all_folders"),
          ),
        })),
      }
      return [recent, allFolders]
    },
    // Deleted folders, or ones no longer visible, silently drop out.
    recentFolders() {
      return this.recentFolderIds
        .map((id) => this.folders.find((folder) => folder._id === id))
        .filter(Boolean)
    },
  },
  methods: {
    navigate(folderId) {
      this.browsingId = folderId
      this.isCreatingFolder = false
      this.$nextTick(() => this.$refs.browser?.focusContent())
    },
    // The field leaves: keyboard users carry on from the button that opened it.
    cancelCreateFolder() {
      this.isCreatingFolder = false
      this.$nextTick(() => this.$refs.createButton?.$el.focus())
    },
    createFolderHere(name) {
      return this.createFolder({
        name,
        parentId: this.isAllFolders ? null : this.browsedFolderId,
      })
    },
    // The picker stays where it is: the new folder shows in the list,
    // and keyboard users carry on from it.
    showCreatedFolder(folder) {
      this.isCreatingFolder = false
      this.$nextTick(() => this.$refs.browser?.focusFolder(folder._id))
    },
  },
}
</script>
