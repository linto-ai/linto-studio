<template>
  <component
    :is="tag"
    class="settings-section flex col"
    :aria-labelledby="titleId"
    v-on="formListeners">
    <SectionHeading
      :title="title"
      :subtitle="subtitle"
      :level="level"
      :titleId="titleId"
      :variant="variant">
      <template v-if="$slots.actions" #actions>
        <slot name="actions" />
      </template>
    </SectionHeading>
    <div class="settings-section__body flex col gap-medium">
      <slot />
    </div>
    <!-- Save stays in place, so that nothing moves on the first change. The
         footer slot puts the actions of a section at the same place. -->
    <div
      v-if="tag === 'form' || $slots.footer"
      class="flex align-center gap-small wrap">
      <Button
        v-if="tag === 'form'"
        type="submit"
        variant="primary"
        size="md"
        :disabled="!dirty || invalid"
        :loading="saving"
        :label="$t('settings_section.save_button')" />
      <Button
        v-if="tag === 'form' && dirty"
        type="reset"
        variant="text"
        size="md"
        :disabled="saving"
        :label="$t('cancel')" />
      <slot name="footer" />
    </div>
  </component>
</template>

<script>
// A titled section of a settings page, separated from the previous one by a
// line. As a form, Save is always shown and enabled once its fields differ
// from the saved values, Cancel then shows beside it; it emits submit and
// reset (the native ones are prevented).
import SectionHeading from "@/components/molecules/SectionHeading.vue"

export default {
  name: "SettingsSection",
  props: {
    title: { type: String, required: true },
    subtitle: { type: String, default: null },
    tag: {
      type: String,
      default: "section",
      validator: (value) => ["section", "form"].includes(value),
    },
    // The page has no title of its own: its sections are the top headings
    level: { type: String, default: "h2" },
    variant: { type: String, default: "default" },
    // Form only: the fields differ from the saved values
    dirty: { type: Boolean, default: false },
    // Form only: the values are being saved
    saving: { type: Boolean, default: false },
    // Form only: the values cannot be saved as they are. Save stays
    // disabled, Cancel still shows once they changed.
    invalid: { type: Boolean, default: false },
  },
  computed: {
    titleId() {
      return `settings-section-title-${this._uid}`
    },
    // A section lets the submit of a form nested in it go through
    formListeners() {
      if (this.tag !== "form") return {}
      return { submit: this.submit, reset: this.reset }
    },
  },
  methods: {
    submit(event) {
      event.preventDefault()
      this.$emit("submit")
    },
    reset(event) {
      event.preventDefault()
      this.$emit("reset")
    },
  },
  components: { SectionHeading },
}
</script>

<style lang="scss" scoped>
// Heading, fields and buttons stand further apart than the fields between
// them, so that each reads as its own block
.settings-section {
  gap: calc(var(--medium-gap) * 1.5);
  margin: 0;
}

// Nothing to show (only v-if comments): no block, no gap for it
.settings-section__body:empty {
  display: none;
}

.settings-section + .settings-section {
  padding-top: var(--large-gap);
  border-top: 1px solid var(--neutral-20);
}
</style>
