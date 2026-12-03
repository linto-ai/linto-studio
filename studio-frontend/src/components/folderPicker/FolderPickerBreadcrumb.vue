<template>
  <nav
    class="folder-picker__breadcrumb"
    :aria-label="$t('folders.picker.breadcrumb')">
    <ol class="folder-picker__crumbs">
      <li
        v-for="(crumb, index) in crumbs"
        :key="crumb.folderId ?? 'media'"
        class="folder-picker__crumb">
        <span
          v-if="index === crumbs.length - 1"
          ref="current"
          class="folder-picker__crumb-current"
          aria-current="location"
          :title="crumb.name"
          tabindex="-1">
          {{ crumb.name }}
        </span>
        <template v-else>
          <button
            type="button"
            class="folder-picker__crumb-button"
            :title="crumb.name"
            @click="$emit('navigate', crumb.folderId)">
            {{ crumb.name }}
          </button>
          <PhIcon
            name="caret-right"
            size="sm"
            class="folder-picker__crumb-separator"
            aria-hidden="true" />
        </template>
      </li>
    </ol>
  </nav>
</template>

<script>
// Where the picker stands, from the "Dossiers" level down. Every crumb but
// the last goes back up to it.
export default {
  name: "FolderPickerBreadcrumb",
  props: {
    // [{ folderId, name }], the top first, the browsed place last
    crumbs: { type: Array, required: true },
  },
  methods: {
    focusCurrent() {
      this.$refs.current?.[0]?.focus()
    },
  },
}
</script>
