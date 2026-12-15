<script setup lang="ts">
import { useId } from "vue"
import {
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
  type FocusOutsideEvent,
  type PointerDownOutsideEvent,
} from "reka-ui"
import { Button, RangeSlider, SwitchToggle } from "@linto-ai/transcript-ui-ui"
import { useI18n } from "@linto-ai/transcript-ui-i18n"

defineProps<{
  fontSize: number
  watermarkDisplay: boolean
  watermarkPinned: boolean
  showWatermarkSettings: boolean
}>()

const emit = defineEmits<{
  "update:fontSize": [value: number]
  "update:watermarkDisplay": [value: boolean]
  "update:watermarkPinned": [value: boolean]
}>()

const { t } = useI18n()

// The switch is a bare checkbox with no built-in name, so the visible text
// has to be a real <label> pointing at it.
const watermarkDisplayId = useId()
const watermarkPinnedId = useId()

// reka-ui decides whether a pointerdown or focusin happened outside the
// popover from a document listener reading event.target. Inside the editor's
// shadow root that target is retargeted to the host element, so a click on the
// trigger counts as outside: the popover closes, then the trigger's click
// reopens it. The wrapper sees the same events before the document does, with
// their real target, so it records them and the popover ignores those.
const eventsInsideOptions = new WeakSet<Event>()

function rememberEventInsideOptions(event: Event): void {
  eventsInsideOptions.add(event)
}

function keepOpenOnEventInsideOptions(
  event: PointerDownOutsideEvent | FocusOutsideEvent,
): void {
  if (eventsInsideOptions.has(event.detail.originalEvent)) {
    event.preventDefault()
  }
}
</script>

<template>
  <div
    class="subtitle-options"
    @pointerdown="rememberEventInsideOptions"
    @focusin="rememberEventInsideOptions">
    <PopoverRoot>
      <PopoverTrigger as-child>
        <Button
          variant="transparent"
          icon="a-large-small"
          :label="t('subtitle.options')" />
      </PopoverTrigger>
      <!-- Not portalled: the panel must stay inside the editor's shadow root
           to get its styles. -->
      <PopoverPortal disabled>
        <PopoverContent
          class="subtitle-options__panel"
          position-strategy="absolute"
          side="top"
          align="end"
          :side-offset="4"
          @interact-outside="keepOpenOnEventInsideOptions">
          <RangeSlider
            :model-value="fontSize"
            :label="t('subtitle.fontSize')"
            :min="20"
            :max="80"
            :step="2"
            @update:model-value="emit('update:fontSize', $event)" />
          <template v-if="showWatermarkSettings">
            <div class="subtitle-options__toggle">
              <label :for="watermarkDisplayId">
                {{ t("subtitle.showWatermark") }}
              </label>
              <SwitchToggle
                :id="watermarkDisplayId"
                :model-value="watermarkDisplay"
                @update:model-value="emit('update:watermarkDisplay', $event)" />
            </div>
            <div v-if="watermarkDisplay" class="subtitle-options__toggle">
              <label :for="watermarkPinnedId">
                {{ t("subtitle.pinWatermark") }}
              </label>
              <SwitchToggle
                :id="watermarkPinnedId"
                :model-value="watermarkPinned"
                @update:model-value="emit('update:watermarkPinned', $event)" />
            </div>
          </template>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<!-- Not scoped: reka-ui wraps the content in its own positioning element, so
     the scope attribute would not land on the panel. Prefixed by the editor
     root, like the other popovers of the ui package. -->
<style>
.transcript-ui-root .subtitle-options__panel {
  display: flex;
  flex-direction: column;
  min-width: 260px;
  padding: var(--spacing-xs);
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: 0 8px 24px
    color-mix(in srgb, var(--color-text-primary) 15%, transparent);
  z-index: var(--z-dropdown);
}

.transcript-ui-root .subtitle-options__toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  padding: var(--spacing-sm);
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

.transcript-ui-root .subtitle-options__toggle label {
  cursor: pointer;
}
</style>
