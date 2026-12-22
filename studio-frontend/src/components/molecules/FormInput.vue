<template>
  <div
    class="form-field"
    :class="formFieldClasses"
    :data-handles-escape="shouldShowConfirmationButtons || null">
    <div class="form-field__header" v-if="field.label">
      <label class="form-field__label field-label" :for="id">
        {{ field.label }}
      </label>
      <slot name="content-after-label"></slot>
    </div>

    <div class="form-field__input-wrapper">
      <slot></slot>
      <slot
        v-if="$scopedSlots['custom-input']"
        name="custom-input"
        v-bind:id="id"
        :disabled="disabled"></slot>
      <component
        :is="code ? 'pre' : 'div'"
        v-else-if="readonly && editValue"
        class="form-field__readonly"
        :class="{ 'form-field__readonly--fit-content': readonlyFitContent }"
        >{{ editValue }}</component
      >
      <div
        v-else-if="readonly && !editValue"
        class="form-field__readonly empty"
        :class="{ 'form-field__readonly--fit-content': readonlyFitContent }">
        {{ $t("form_field.empty_value") }}
      </div>
      <input
        v-else-if="!textarea && !hasPrefix"
        :class="inputClasses"
        :type="type"
        :disabled="disabled"
        :id="id"
        :aria-describedby="hintId"
        :autocomplete="autocomplete"
        :placeholder="placeholder"
        :readonly="isSaving"
        :aria-busy="isSaving || null"
        ref="input"
        v-model="editValue"
        @input="onInput"
        @change="onChange"
        @keydown="keydown"
        v-bind="field.customParams" />
      <InputItem
        v-else-if="!textarea"
        :input-id="id"
        :disabled="disabled"
        :error="isInError"
        :fullwidth="!!inputFullWidth">
        <template #prefix>
          <PhIcon :name="field.leadingIcon" />
        </template>
        <input
          :class="inputClasses"
          :type="type"
          :disabled="disabled"
          :id="id"
          :aria-describedby="hintId"
          :autocomplete="autocomplete"
          :placeholder="placeholder"
          :readonly="isSaving"
          :aria-busy="isSaving || null"
          ref="input"
          v-model="editValue"
          @input="onInput"
          @change="onChange"
          @keydown="keydown"
          v-bind="field.customParams" />
      </InputItem>
      <textarea
        v-else
        :class="textareaClasses"
        :disabled="disabled"
        :id="id"
        :aria-describedby="hintId"
        :readonly="isSaving"
        :aria-busy="isSaving || null"
        ref="input"
        v-model="editValue"
        @change="onChange"
        @keydown="keydown" />

      <div v-if="shouldShowConfirmationButtons" class="form-field__actions">
        <Button
          type="button"
          @click="cancel"
          :title="$t ? $t('cancel') : 'Cancel'"
          icon="x"
          variant="secondary"
          size="sm"
          :disabled="isSaving"
          class="form-field__cancel-btn" />
        <Button
          type="button"
          @click="apply"
          :title="$t ? $t('apply') : 'Apply'"
          icon="check"
          variant="primary"
          size="sm"
          :disabled="isSaving"
          :loading="isSavingFeedbackShown"
          class="form-field__apply-btn" />
      </div>
      <div
        v-else-if="withConfirmation"
        class="form-field__actions form-field__actions--placeholder"></div>

      <slot name="content-after-input"></slot>
    </div>

    <slot name="content-bottom-input"></slot>

    <p v-if="hasHint" :id="hintId" class="form-field__hint field-hint">
      <slot name="hint">{{ hint }}</slot>
    </p>

    <div class="form-field__info" v-if="this.isInError">
      <span class="form-field__error">{{ field.error }}</span>
    </div>
  </div>
  <!-- <LabeledValue v-else :label="field.label" :value="editValue" /> -->
</template>
<script>
import { Fragment } from "vue-fragment"
import LabeledValue from "@/components/atoms/LabeledValue.vue"
import Button from "@/components/atoms/Button.vue"
import InputItem from "@/components/atoms/InputItem.vue"
import PhIcon from "@/components/atoms/PhIcon.vue"
import { generateId } from "@/tools/generateId.js"

// A save shorter than this shows no spinner: it would only flicker.
const SAVING_FEEDBACK_DELAY = 1000

export default {
  props: {
    field: {
      type: Object,
      required: true,
    },
    value: {
      type: String,
      default: undefined,
    },
    modelValue: {
      type: String,
      default: undefined,
    },
    withConfirmation: {
      type: Boolean,
      default: false,
    },
    // Confirmation buttons and keys stay active when nothing has changed, for a
    // field opened on purpose: it always needs a way out.
    confirmWithoutChange: {
      type: Boolean,
      default: false,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    inputId: {
      type: String,
      default: null,
    },
    inputFullWidth: {
      type: Boolean,
      default: null,
    },
    focus: {
      type: Boolean,
      default: false,
    },
    textarea: {
      type: Boolean,
      default: false,
    },
    readonly: {
      type: Boolean,
      default: false,
    },
    readonlyFitContent: {
      type: Boolean,
      default: false,
    },
    inline: {
      type: Boolean,
      default: false,
    },
    // Size the field to its content instead of stretching to full width.
    autoWidth: {
      type: Boolean,
      default: false,
    },
    code: {
      type: Boolean,
      default: false,
    },
    // Help shown under the field and read with it; the hint slot takes
    // its place for a richer content
    hint: {
      type: String,
      default: null,
    },
    // With confirmation: async (value) => boolean, run when the value is
    // confirmed. The field waits for it (read-only, buttons and keys off,
    // a spinner after a second) and only confirms the value on true; on
    // false it stays open, the function telling why through field.error.
    // It must not throw. "saving" is emitted with true, then false.
    save: {
      type: Function,
      default: null,
    },
  },
  data() {
    const initialValue = this.modelValue ?? this.value ?? this.field.value ?? ""
    return {
      id: this.inputId || generateId(),
      editValue: initialValue,
      originalValue: initialValue,
      isSaving: false,
      isSavingFeedbackShown: false,
    }
  },
  computed: {
    hasHint() {
      return !!this.hint || !!this.$scopedSlots.hint
    },
    hintId() {
      return this.hasHint ? `${this.id}-hint` : null
    },
    type() {
      return this.field.type || "text"
    },
    autocomplete() {
      return this.field.autocomplete || null
    },
    placeholder() {
      return this.field?.placeholder || null
    },
    hasChanged() {
      return this.editValue !== this.originalValue
    },
    shouldShowConfirmationButtons() {
      return (
        this.withConfirmation && (this.hasChanged || this.confirmWithoutChange)
      )
    },
    formFieldClasses() {
      return {
        "form-field--inline": this.inline,
        "form-field--disabled": this.disabled,
        "form-field--error": this.isInError,
        "form-field--with-confirmation": this.withConfirmation,
        "form-field--confirm-without-change": this.confirmWithoutChange,
        "form-field--auto-width": this.autoWidth,
        "form-field--saving": this.isSaving,
      }
    },
    inputClasses() {
      return {
        "form-field__input": true,
        "form-field__input--fullwidth": this.inputFullWidth,
        "form-field__input--disabled": this.disabled,
        "form-field__input--error": this.isInError,
        // Marks the input for InputItem's strip when a leading prefix is shown.
        "input-box__input": this.hasPrefix,
      }
    },
    textareaClasses() {
      return {
        "form-field__textarea": true,
        "form-field__input--fullwidth": this.inputFullWidth,
        "form-field__input--disabled": this.disabled,
        "form-field__input--error": this.isInError,
      }
    },
    isInError() {
      return this.field.error !== null && this.field.error !== undefined
    },
    // A leading icon (input prefix) is requested via the field descriptor.
    // Only the plain text-input branch supports it (not textarea/readonly).
    hasPrefix() {
      return !!this.field.leadingIcon
    },
  },
  watch: {
    modelValue(newVal) {
      if (newVal !== undefined && newVal !== this.editValue) {
        this.editValue = newVal
        this.originalValue = newVal
      }
    },
    value(newVal) {
      if (newVal !== undefined && newVal !== this.editValue) {
        this.editValue = newVal
        this.originalValue = newVal
      }
    },
    "field.value"(newVal) {
      if (
        this.modelValue === undefined &&
        this.value === undefined &&
        newVal !== this.editValue
      ) {
        this.editValue = newVal
        this.originalValue = newVal
      }
    },
  },
  mounted() {
    if (this.focus) {
      this.$nextTick(() => {
        this.$refs.input.focus()
      })
    }
  },
  methods: {
    onInput(e) {
      if (!this.withConfirmation) {
        this.$emit("update:modelValue", this.editValue)
        this.$emit("input", this.editValue)
      }
    },
    onChange(e) {
      this.$emit("update:modelValue", this.editValue)
      this.$emit("input", this.editValue)
    },
    apply(e) {
      e && e.stopPropagation()
      if (this.isSaving) return
      if (this.save) {
        this.saveThenConfirm(e)
        return
      }
      this.confirm(e)
    },
    confirm(e) {
      this.originalValue = this.editValue
      this.$emit("update:modelValue", this.editValue)
      this.$emit("input", this.editValue)
      this.$emit("on-confirm", e)
    },
    async saveThenConfirm(e) {
      this.startSaving()
      const isSaved = await this.runSave()
      // Destroyed meanwhile: beforeDestroy already stopped the saving.
      if (!this.isSaving) return
      this.stopSaving()
      if (isSaved) this.confirm(e)
    },
    async runSave() {
      try {
        return await this.save(this.editValue)
      } catch (error) {
        console.error("FormInput save failed", error)
        return false
      }
    },
    startSaving() {
      // The check button may hold the focus, and it gets disabled: the
      // browser would drop the focus on the page. The input, read-only
      // while saving, keeps it, so Escape and Tab stay in the field.
      if (document.activeElement !== this.$refs.input) this.$refs.input?.focus()
      this.isSaving = true
      this.$emit("saving", true)
      this.savingFeedbackTimer = setTimeout(() => {
        this.isSavingFeedbackShown = true
      }, SAVING_FEEDBACK_DELAY)
    },
    stopSaving() {
      clearTimeout(this.savingFeedbackTimer)
      this.isSavingFeedbackShown = false
      this.isSaving = false
      this.$emit("saving", false)
    },
    cancel(e) {
      e && e.stopPropagation()
      if (this.isSaving) return
      this.editValue = this.originalValue
      this.$emit("on-cancel", e)
    },
    keydown(e) {
      // While saving, Enter and Escape would confirm or cancel again.
      if (this.isSaving && (e.key === "Enter" || e.key === "Escape")) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      if (
        e.key == "Enter" &&
        this.shouldShowConfirmationButtons &&
        !e.shiftKey
      ) {
        e.preventDefault()
        this.apply()
      } else if (e.key == "Escape" && this.shouldShowConfirmationButtons) {
        e.preventDefault()
        this.cancel()
      } else {
        if (this.withConfirmation) {
          e.stopPropagation()
        }
      }
    },
  },
  // Destroyed while saving: the parent must not stay waiting.
  beforeDestroy() {
    if (this.isSaving) this.stopSaving()
  },
  components: { Fragment, LabeledValue, Button, InputItem, PhIcon },
}
</script>

<style lang="scss" scoped>
.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;

  // Shrink to content (opt-in) instead of the default full width.
  &--auto-width {
    width: auto;
  }

  /* Header with label */
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  // Typographic identity (weight/size/color/line-height) comes from the
  // shared .field-label utility class — only layout stays local here.
  &__label {
    display: block;
    margin: 0;
  }

  .form-field__readonly {
    padding: 0.25rem;
    box-sizing: border-box;
    margin: 0;
    flex: 1;
    align-self: center;

    &.empty {
      font-style: italic;
    }

    &--fit-content {
      flex: 0 1 auto;
    }
  }

  pre.form-field__readonly {
    overflow: auto;
    background-color: var(--neutral-5);
    border: 1px solid var(--neutral-30);
  }

  /* Input wrapper with actions */
  &__input-wrapper {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    width: 100%;
  }

  /* Base input styles */
  &__input,
  &__textarea {
    flex: 1;
    padding: 0.75rem;
    border: var(--border-input);
    border-radius: var(--border-radius-sm);
    font-family: inherit;
    font-size: 0.875rem;
    line-height: 1.4;
    color: var(--text-primary);
    background-color: var(--background-primary);
    transition: all 0.2s ease;
    outline: none;

    &::placeholder {
      color: var(--text-secondary);
      opacity: 1;
    }

    &:hover:not(:disabled) {
      border-color: var(--neutral-40);
    }

    &:focus {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 3px var(--primary-soft);
    }

    &--fullwidth {
      width: 100%;
      max-width: none;
    }

    &--disabled {
      background-color: var(--neutral-10);
      color: var(--text-disabled);
      cursor: not-allowed;
      border-color: var(--neutral-20);

      &::placeholder {
        color: var(--text-disabled);
      }
    }

    &--error {
      border-color: var(--danger-color);

      &:focus {
        border-color: var(--danger-color);
        box-shadow: 0 0 0 3px var(--danger-soft);
      }
    }
  }

  &__textarea {
    resize: vertical;
    min-height: 4rem;
    max-height: 12rem;
  }

  /* Actions (confirmation buttons) */
  &__actions {
    display: flex;
    align-items: flex-start;
    gap: 0.25rem;
    flex-shrink: 0;
    margin-top: 0.125rem;

    &--placeholder {
      height: 2rem;
      opacity: 0;
      pointer-events: none;
    }
  }

  /* Custom button styles for form actions */
  :deep(.form-field__cancel-btn),
  :deep(.form-field__apply-btn) {
    border: 1px solid var(--neutral-30) !important;
    border-radius: var(--border-radius-sm) !important;
    transition: all 0.3s ease !important;
    backdrop-filter: blur(10px);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

    &:hover {
      transform: translateY(-1px) !important;
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15) !important;
    }

    &:active {
      transform: translateY(0) !important;
      transition: all 0.1s ease !important;
    }
  }

  :deep(.form-field__cancel-btn) {
    background-color: var(--background-primary) !important;
    border-color: var(--neutral-40) !important;
    color: var(--text-secondary) !important;

    .icon-svg {
      color: var(--text-secondary) !important;
    }

    &:hover {
      border-color: var(--danger-color) !important;
      background-color: var(--danger-soft) !important;
      color: var(--danger-color) !important;

      .icon-svg {
        color: var(--danger-color) !important;
      }
    }
  }

  :deep(.form-field__apply-btn) {
    background-color: var(--primary-soft) !important;
    border-color: var(--primary-color) !important;
    color: var(--primary-color) !important;

    .icon-svg {
      color: var(--primary-color) !important;
    }

    &:hover {
      background-color: var(--primary-color) !important;
      border-color: var(--primary-dark, #0056b3) !important;
      color: var(--primary-contrast) !important;

      .icon-svg {
        color: var(--primary-contrast) !important;
      }
    }
  }

  /* Info section (errors, help text) */
  &__info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: -0.25rem;
  }

  &__hint {
    margin: 0;
  }

  &__error {
    font-size: 0.75rem;
    color: var(--danger-color);
    line-height: 1.2;
    margin: 0;
  }

  /* Variants */
  &--inline {
    flex-direction: row;
    align-items: center;
    gap: 1rem;

    .form-field__header {
      flex-shrink: 0;
      min-width: 120px;
    }

    .form-field__input-wrapper {
      flex: 1;
    }

    .form-field__info {
      margin-top: 0;
      margin-left: 1rem;
    }
  }

  // &--disabled {
  //   opacity: 0.7;
  // }

  &--error {
    .form-field__label {
      color: var(--danger-color);
    }
  }

  /* Improved focus management for confirmation mode */
  &--with-confirmation {
    .form-field__input:focus,
    .form-field__textarea:focus {
      border-color: var(--primary-color);
      box-shadow: 0 0 0 3px var(--primary-soft);
    }

    .form-field__actions {
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    &:focus-within .form-field__actions {
      opacity: 1;
    }
  }

  // Still open after the focus left: the buttons remain the way out.
  &--confirm-without-change .form-field__actions {
    opacity: 1;
  }

  /* Auto-confirmation mode (when changes are detected) */
  &:not(&--with-confirmation) {
    .form-field__actions {
      opacity: 0;
      transform: translateX(10px);
      transition: all 0.3s ease;
    }

    &:hover .form-field__actions,
    &:focus-within .form-field__actions {
      opacity: 1;
      transform: translateX(0);
    }
  }
}

/* Focus styles for better accessibility */
.form-field__input:focus-visible,
.form-field__textarea:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: -2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  .form-field__input,
  .form-field__textarea {
    border-width: 2px;
  }
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  .form-field__input,
  .form-field__textarea,
  .form-field__actions {
    transition: none;
  }
}
</style>
