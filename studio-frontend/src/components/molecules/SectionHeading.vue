<template>
  <header class="section-heading flex col">
    <!-- Title then actions on one line; the actions go under the title when
         the line runs out of room -->
    <div class="flex align-center gap-medium wrap">
      <component
        :is="level"
        :id="titleId"
        class="section-heading__title"
        :class="`section-heading__title--${variant}`"
        >{{ title }}</component
      >
      <div v-if="$slots.actions" class="flex wrap gap-small">
        <slot name="actions" />
      </div>
    </div>
    <span v-if="subtitle || $slots.subtitle" class="section-heading__subtitle">
      <slot name="subtitle">{{ subtitle }}</slot>
    </span>
  </header>
</template>

<script>
// Title of a section, with actions (buttons) right after it and an optional
// muted subtitle under both.
export default {
  name: "SectionHeading",
  props: {
    title: { type: String, required: true },
    subtitle: { type: String, default: null },
    // Heading level of the title in the page outline
    level: {
      type: String,
      default: "h3",
      validator: (value) => ["h2", "h3", "h4"].includes(value),
    },
    // Lets the enclosing section or form be labelled by the title
    titleId: { type: String, default: null },
    variant: {
      type: String,
      default: "default",
      validator: (value) => ["default", "danger"].includes(value),
    },
  },
}
</script>

<style lang="scss" scoped>
.section-heading {
  margin: 0;
  padding: 0;

  &__title {
    // Global headings span the row and carry margins: this one sits beside
    // its actions
    width: auto;
    margin: 0;
    padding: 0;
    // Large and light, so that it does not read as a field label
    font-size: var(--text-2xl);
    font-weight: 400;

    &--danger {
      color: var(--danger-color);
    }
  }

  &__subtitle {
    display: flex;
    flex-direction: column;
    font-size: var(--text-sm);
    color: var(--text-secondary);
  }
}
</style>
