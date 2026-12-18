<template>
  <p class="temporary-message flex align-center gap-tiny" role="status">
    <template v-if="value">
      <PhIcon
        name="check-circle"
        size="sm"
        color="var(--success-color)"
        class="temporary-message__icon"
        aria-hidden="true" />
      <span>{{ value }}</span>
    </template>
  </p>
</template>

<script>
import PhIcon from "./PhIcon.vue"

const MESSAGE_DURATION = 3000

// Tells that an action succeeded, then goes away. v-model: the message, set
// back to "" after a moment.
export default {
  name: "TemporaryMessage",
  components: { PhIcon },
  props: {
    value: { type: String, default: "" },
  },
  watch: {
    value: { handler: "startTimer", immediate: true },
  },
  beforeDestroy() {
    clearTimeout(this.timer)
  },
  methods: {
    startTimer() {
      clearTimeout(this.timer)
      if (!this.value) return
      this.timer = setTimeout(() => this.$emit("input", ""), MESSAGE_DURATION)
    },
  },
}
</script>

<style lang="scss" scoped>
// Keeps its line when empty: what is around must not move as the message
// comes and goes
.temporary-message {
  min-height: 1.5rem;
  margin: 0;
  font-size: var(--text-sm);
  line-height: 1.4;
  color: var(--text-primary);
}

.temporary-message__icon {
  flex-shrink: 0;
}
</style>
