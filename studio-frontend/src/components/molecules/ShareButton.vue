<template>
  <Button
    class="share-button"
    :class="{ 'share-button--public': isPublic }"
    variant="secondary"
    size="sm"
    icon="share-network"
    :title="stateLabel"
    @click="$emit('click')">
    {{ $t("quick_session.share.button") }}
    <span class="share-button__state" role="img" :aria-label="stateLabel">
      <PhIcon :name="isPublic ? 'lock-simple-open' : 'lock-simple'" size="sm" />
    </span>
  </Button>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"

// "Share" button ending with the sharing state: a closed lock while only the
// owner sees the session, an open one once anyone with the link follows it.
export default {
  name: "ShareButton",
  props: {
    isPublic: { type: Boolean, required: true },
  },
  computed: {
    stateLabel() {
      return this.isPublic
        ? this.$t("quick_session.share.state_public")
        : this.$t("quick_session.share.state_private")
    },
  },
  components: { PhIcon },
}
</script>

<style scoped>
/* The state segment fills the right end of the button, edge to edge */
.share-button {
  --btn-padding: 0 0 0 0.75rem;
  align-items: stretch;
}

.share-button :deep(.icon) {
  align-self: center;
}

.share-button :deep(.label) {
  display: flex;
  align-items: center;
  gap: var(--small-gap);
}

.share-button__state {
  align-self: stretch;
  display: flex;
  align-items: center;
  margin-left: auto;
  padding: 0 var(--small-gap);
  border-left: 1px solid var(--btn-border-color);
  background-color: var(--neutral-20);
  color: var(--neutral-100);
}

.share-button--public .share-button__state {
  background-color: var(--warning-color);
}
</style>
