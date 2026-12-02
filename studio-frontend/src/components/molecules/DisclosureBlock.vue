<template>
  <details class="disclosure" :open="value" @toggle="onToggle">
    <summary class="disclosure__summary flex align-center gap-small">
      <PhIcon name="caret-right" size="sm" class="disclosure__caret" />
      <span class="field-label">{{ summary }}</span>
    </summary>
    <div class="disclosure__body flex col gap-medium">
      <slot />
    </div>
  </details>
</template>

<script>
// Block of content folded under a summary line, open or closed with v-model.
export default {
  name: "DisclosureBlock",
  props: {
    summary: { type: String, required: true },
    // Open state
    value: { type: Boolean, default: false },
  },
  methods: {
    // Also fired when the parent opens it: only report a change
    onToggle(event) {
      if (event.target.open !== this.value) {
        this.$emit("input", event.target.open)
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.disclosure__summary {
  cursor: pointer;
  list-style: none;
  width: fit-content;

  &::-webkit-details-marker {
    display: none;
  }
}

.disclosure__caret {
  transition: transform 0.15s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}

.disclosure[open] .disclosure__caret {
  transform: rotate(90deg);
}

.disclosure__body {
  padding-top: var(--medium-gap);
}
</style>
