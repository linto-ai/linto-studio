<template>
  <div class="settings-page flex col">
    <slot />
  </div>
</template>

<script>
// Column of a settings page, its SettingsSection stacked in it. No
// title of its own: the tab that opens the page already names it.
export default {
  name: "SettingsPage",
}
</script>

<style lang="scss" scoped>
.settings-page {
  gap: var(--large-gap);
  padding: var(--medium-gap) var(--large-gap);
}
</style>
