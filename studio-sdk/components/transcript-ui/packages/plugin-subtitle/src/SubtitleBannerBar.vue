<script setup lang="ts">
import { Button, EditorIcon } from "@linto-ai/transcript-ui-ui"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import SubtitleOptions from "./SubtitleOptions.vue"

defineProps<{
  titleId: string
  fontSize: number
  watermarkDisplay: boolean
  watermarkPinned: boolean
  showWatermarkSettings: boolean
}>()

const emit = defineEmits<{
  "update:fontSize": [value: number]
  "update:watermarkDisplay": [value: boolean]
  "update:watermarkPinned": [value: boolean]
  fullscreen: []
}>()

const { t } = useI18n()
</script>

<template>
  <header class="subtitle-banner-bar">
    <h2 :id="titleId" class="subtitle-banner-bar__title">
      <EditorIcon name="captions" :size="16" />
      {{ t("subtitle.title") }}
    </h2>
    <div class="subtitle-banner-bar__actions">
      <SubtitleOptions
        :font-size="fontSize"
        :watermark-display="watermarkDisplay"
        :watermark-pinned="watermarkPinned"
        :show-watermark-settings="showWatermarkSettings"
        @update:font-size="emit('update:fontSize', $event)"
        @update:watermark-display="emit('update:watermarkDisplay', $event)"
        @update:watermark-pinned="emit('update:watermarkPinned', $event)" />
      <Button
        variant="transparent"
        icon="maximize"
        :label="t('subtitle.fullscreen')"
        @click="emit('fullscreen')" />
    </div>
  </header>
</template>

<style scoped>
.subtitle-banner-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  padding: var(--spacing-xxs) var(--spacing-sm);
  background-color: var(--color-surface);
  border-top: 1px solid var(--color-border);
}

.subtitle-banner-bar__title {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  margin: 0;
  font-size: var(--font-size-xs);
  font-weight: 600;
  color: var(--color-text-primary);
}

.subtitle-banner-bar__actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}
</style>
