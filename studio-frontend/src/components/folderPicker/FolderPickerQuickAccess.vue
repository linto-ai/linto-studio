<template>
  <nav
    class="folder-picker__quick-access"
    :aria-label="$t('folders.picker.quick_access')">
    <section
      v-for="section in sections"
      :key="section.key"
      class="folder-picker__section"
      :aria-labelledby="section.title ? titleId(section) : null">
      <h3
        v-if="section.title"
        :id="titleId(section)"
        class="folder-picker__section-title">
        {{ section.title }}
      </h3>
      <ul class="folder-picker__list">
        <li v-for="entry in section.entries" :key="entry.folderId ?? 'media'">
          <FolderPickerRow
            v-bind="entry"
            @navigate="$emit('navigate', $event)" />
        </li>
      </ul>
    </section>
  </nav>
</template>

<script>
import FolderPickerRow from "./FolderPickerRow.vue"

// Shortcuts shown beside the browser: one section per source (recently used
// folders and the "Dossiers" level today, favorites one day).
export default {
  name: "FolderPickerQuickAccess",
  components: { FolderPickerRow },
  props: {
    // [{ key, title?, entries: [FolderPickerRow props] }]
    sections: { type: Array, required: true },
  },
  methods: {
    titleId(section) {
      return `folder-picker-${this._uid}-${section.key}`
    },
  },
}
</script>
