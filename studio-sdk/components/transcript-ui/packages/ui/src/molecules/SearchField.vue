<script setup lang="ts">
import { useTemplateRef } from "vue"
import Button from "../atoms/Button.vue"
import EditorIcon from "../atoms/EditorIcon.vue"
import { useI18n } from "@linto-ai/transcript-ui-i18n"

defineProps<{
  modelValue: string
  /** Accessible name of the field: there is no visible label. */
  label: string
  placeholder?: string
}>()

const emit = defineEmits<{
  "update:modelValue": [value: string]
  keydown: [event: KeyboardEvent]
}>()

const { t } = useI18n()
const inputRef = useTemplateRef<HTMLInputElement>("input")

function onInput(event: Event): void {
  emit("update:modelValue", (event.target as HTMLInputElement).value)
}

// The field keeps the focus: clearing is a step of the search, not its end.
function onClear(): void {
  emit("update:modelValue", "")
  inputRef.value?.focus()
}

defineExpose({ focus: () => inputRef.value?.focus() })
</script>

<template>
  <div class="search-field">
    <EditorIcon name="search" :size="16" class="search-field__icon" />
    <input
      ref="input"
      type="search"
      class="search-field__input"
      :value="modelValue"
      :aria-label="label"
      :placeholder="placeholder"
      autocomplete="off"
      @input="onInput"
      @keydown="emit('keydown', $event)" />
    <Button
      v-if="modelValue"
      icon="x"
      size="sm"
      variant="transparent"
      :aria-label="t('searchField.clear')"
      @click="onClear" />
  </div>
</template>

<style scoped>
.search-field {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  height: 36px;
  padding-inline: var(--spacing-sm) var(--spacing-xxs);
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  transition:
    border-color var(--transition-duration),
    box-shadow var(--transition-duration);
}

.search-field:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px
    color-mix(in srgb, var(--color-primary) 20%, transparent);
}

.search-field__icon {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.transcript-ui-root .search-field__input {
  all: unset;
  flex: 1;
  min-width: 0;
  height: 100%;
  font: inherit;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.search-field__input::placeholder {
  color: var(--color-text-muted);
  opacity: 1;
}

/* The clear button above replaces the browser's own, which only some
   browsers draw. */
.search-field__input::-webkit-search-cancel-button {
  appearance: none;
}
</style>
