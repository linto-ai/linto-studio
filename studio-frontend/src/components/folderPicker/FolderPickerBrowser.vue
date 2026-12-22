<template>
  <section class="folder-picker__browser" :aria-label="browsedName">
    <div class="folder-picker__toolbar" :inert="isSavingFolder || null">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        icon="arrow-up"
        class="folder-picker__back"
        :disabled="isAllFolders"
        :aria-label="$t('folders.picker.back')"
        @click="$emit('navigate', parentId)" />
      <FolderPickerBreadcrumb
        ref="breadcrumb"
        :crumbs="crumbs"
        @navigate="$emit('navigate', $event)" />
    </div>

    <p
      v-if="mediaCountLabel"
      class="folder-picker__count"
      :inert="isSavingFolder || null">
      <PhIcon name="music-notes" size="sm" aria-hidden="true" />
      {{ mediaCountLabel }}
    </p>

    <FolderPickerCreateRow
      v-if="isCreatingFolder"
      :create-folder="createFolder"
      @saving="$emit('saving', $event)"
      @created="$emit('folder-created', $event)"
      @cancel="$emit('cancel-create-folder')" />

    <div v-if="isMedia" class="folder-picker__placeholder">
      <PhIcon name="tray" size="xl" aria-hidden="true" />
      <p>{{ $t("folders.picker.media_placeholder") }}</p>
    </div>
    <ul
      v-else-if="rows.length"
      class="folder-picker__list"
      :inert="isSavingFolder || null">
      <li v-for="row in rows" :key="row.folderId ?? 'media'">
        <FolderPickerRow
          ref="rows"
          v-bind="row"
          @navigate="$emit('navigate', $event)" />
      </li>
    </ul>
    <p v-else-if="!isCreatingFolder" class="folder-picker__empty">
      {{ $t("folders.picker.no_subfolder") }}
    </p>
  </section>
</template>

<script>
import { ALL_FOLDERS } from "@/const/folderPicker.js"
import { describeFolderPosition } from "@/tools/folders/describeFolderPosition.js"
import { buildFolderPath } from "@/tools/folders/buildFolderPath.js"
import { computePluralChoice } from "@/tools/computePluralChoice.js"
import FolderPickerBreadcrumb from "./FolderPickerBreadcrumb.vue"
import FolderPickerRow from "./FolderPickerRow.vue"
import FolderPickerCreateRow from "./FolderPickerCreateRow.vue"

// The browsed place: back button, breadcrumb, then what it holds. The
// "Dossiers" level lists "Médias" and the top-level folders; "Médias" holds
// no folder; a folder shows its media count and its sub-folders.
export default {
  name: "FolderPickerBrowser",
  components: {
    FolderPickerBreadcrumb,
    FolderPickerRow,
    FolderPickerCreateRow,
  },
  props: {
    // Flat list of the organization's folders
    folders: { type: Array, required: true },
    // A known folder id, null for "Médias", or ALL_FOLDERS
    browsingId: { type: String, default: ALL_FOLDERS },
    isCreatingFolder: { type: Boolean, default: false },
    // async (name) => the created folder, or null on failure
    createFolder: { type: Function, default: null },
    // A new folder is being created: everything but its field waits.
    isSavingFolder: { type: Boolean, default: false },
  },
  computed: {
    isAllFolders() {
      return this.browsingId === ALL_FOLDERS
    },
    isMedia() {
      return this.browsingId === null
    },
    position() {
      const folderId = this.isAllFolders ? null : this.browsingId
      return describeFolderPosition(this.folders, folderId)
    },
    rows() {
      const subfolders = this.position.subfolders.map((folder) => ({
        folderId: folder._id,
        name: folder.name,
      }))
      if (!this.isAllFolders) return subfolders
      const media = {
        folderId: null,
        name: this.$t("folders.uncategorized"),
        icon: "tray",
      }
      return [media, ...subfolders]
    },
    crumbs() {
      const top = {
        folderId: ALL_FOLDERS,
        name: this.$t("folders.picker.all_folders"),
      }
      if (this.isAllFolders) return [top]
      if (this.isMedia) {
        return [top, { folderId: null, name: this.$t("folders.uncategorized") }]
      }
      const path = buildFolderPath(this.folders, this.browsingId)
      return [top, ...path.map((f) => ({ folderId: f._id, name: f.name }))]
    },
    browsedName() {
      return this.crumbs[this.crumbs.length - 1].name
    },
    // A top-level folder and "Médias" go back up to the "Dossiers" level.
    parentId() {
      return this.position.parent?._id ?? ALL_FOLDERS
    },
    // The folder's own count, from the flat list. Unknown for "Médias".
    mediaCountLabel() {
      const count = this.position.current?.conversationCount
      if (count === undefined) return ""
      return this.$tc(
        "folders.picker.media_count",
        computePluralChoice(count, this.$i18n.locale),
        { count },
      )
    },
  },
  methods: {
    // The row of a folder, or the content when it is not listed here.
    focusFolder(folderId) {
      const row = this.$refs.rows?.find((r) => r.folderId === folderId)
      if (row) row.$el.focus()
      else this.focusContent()
    },
    // After a move the clicked row is gone: keyboard users carry on from the
    // first row, or from the breadcrumb when there is none.
    focusContent() {
      const firstRow = this.$refs.rows?.[0]
      if (firstRow) firstRow.$el.focus()
      else this.$refs.breadcrumb.focusCurrent()
    },
  },
}
</script>
