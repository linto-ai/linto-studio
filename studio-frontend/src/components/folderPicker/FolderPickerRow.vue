<template>
  <button
    type="button"
    class="folder-picker__row"
    @click="$emit('navigate', folderId)">
    <!-- PhIcon paints with currentColor: the wrapper carries the color. -->
    <span class="folder-picker__row-icon" aria-hidden="true">
      <PhIcon :name="icon" size="md" />
    </span>
    <span class="folder-picker__row-text">
      <span class="folder-picker__row-name">{{ name }}</span>
      <span v-if="path" class="folder-picker__row-path">{{ path }}</span>
    </span>
  </button>
</template>

<script>
// One place of the picker: a folder, "Médias" (null) or the "Dossiers"
// level, in the quick access panel or in the browsed level. Clicking it
// goes there.
export default {
  name: "FolderPickerRow",
  props: {
    // A folder id, null for "Médias", or ALL_FOLDERS
    folderId: { type: String, default: null },
    name: { type: String, required: true },
    icon: { type: String, default: "folder" },
    // Where the place sits, e.g. "Dossiers › Réunions"
    path: { type: String, default: "" },
  },
}
</script>
