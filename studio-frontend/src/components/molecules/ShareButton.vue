<template>
  <Button
    class="share-button"
    :class="{ 'share-button--public': isPublic }"
    variant="secondary"
    size="sm"
    icon="share-network"
    @click="$emit('click')">
    {{ label }}
  </Button>
</template>

<script>
// "Share" button of a quick session: once shared, its label says so and it
// takes a light green background.
export default {
  name: "ShareButton",
  props: {
    isPublic: { type: Boolean, required: true },
  },
  computed: {
    label() {
      return this.isPublic
        ? this.$t("quick_session.share.button_active")
        : this.$t("quick_session.share.button")
    },
  },
}
</script>

<style scoped>
.share-button--public {
  --btn-bg: var(--success-soft);
  --btn-text: var(--success-color);
}
</style>
