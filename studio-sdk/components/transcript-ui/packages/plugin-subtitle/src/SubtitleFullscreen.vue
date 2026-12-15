<script setup lang="ts">
import { computed, onMounted, onUnmounted, useTemplateRef } from "vue"
import { EditorIcon } from "@linto-ai/transcript-ui-ui"
import { useCore } from "@linto-ai/transcript-ui-core"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import { useSubtitleScroller } from "./useSubtitleScroller"
import { useWatermarkCycle } from "./useWatermarkCycle"
import SubtitleWatermark from "./SubtitleWatermark.vue"

const core = useCore()
const { t } = useI18n()
const containerRef = useTemplateRef<HTMLDivElement>("container")
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas")

const fontSize = computed(() => core.subtitle?.fontSize.value ?? 48)
const canDecreaseFontSize = computed(() => fontSize.value > 20)
const canIncreaseFontSize = computed(() => fontSize.value < 80)
const lineHeight = computed(() => 1.2 * fontSize.value)

useSubtitleScroller({
  canvasRef,
  fontSize,
  lineHeight,
})

const { visible: watermarkVisible } = useWatermarkCycle(
  core.subtitle?.watermark,
)

onMounted(async () => {
  const el = containerRef.value
  if (!el) return

  try {
    await el.requestFullscreen()
  } catch (err) {
    console.warn("Fullscreen API not supported:", err)
  }

  try {
    await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock("landscape")
  } catch {
    // Not supported or not allowed
  }
})

// Sync: browser exits fullscreen (Escape key) → update plugin state
function onFullscreenChange() {
  if (!document.fullscreenElement) {
    core.subtitle?.exitFullscreen()
  }
}

onMounted(() => {
  document.addEventListener("fullscreenchange", onFullscreenChange)
})

function decreaseFontSize() {
  core.subtitle?.setFontSize(fontSize.value - 4)
}

function increaseFontSize() {
  core.subtitle?.setFontSize(fontSize.value + 4)
}

function close() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
  core.subtitle?.exitFullscreen()
}

onUnmounted(() => {
  document.removeEventListener("fullscreenchange", onFullscreenChange)

  try {
    ;(screen.orientation as unknown as { unlock(): void }).unlock()
  } catch {
    // Not supported
  }

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
})
</script>

<template>
  <div ref="container" class="subtitle-fullscreen">
    <div class="subtitle-fullscreen__stage">
      <div class="subtitle-fullscreen__controls">
        <button
          type="button"
          class="subtitle-fullscreen__control"
          :aria-label="t('subtitle.decreaseFontSize')"
          :disabled="!canDecreaseFontSize"
          @click="decreaseFontSize">
          <EditorIcon name="a-arrow-down" :size="24" />
        </button>
        <button
          type="button"
          class="subtitle-fullscreen__control"
          :aria-label="t('subtitle.increaseFontSize')"
          :disabled="!canIncreaseFontSize"
          @click="increaseFontSize">
          <EditorIcon name="a-arrow-up" :size="24" />
        </button>
        <button
          type="button"
          class="subtitle-fullscreen__control"
          :aria-label="t('subtitle.exitFullscreen')"
          @click="close">
          <EditorIcon name="x" :size="24" />
        </button>
      </div>
      <canvas
        ref="canvas"
        class="subtitle-fullscreen__canvas"
        :class="{
          'subtitle-fullscreen__canvas--shrunk': watermarkVisible,
        }"></canvas>
      <SubtitleWatermark :visible="watermarkVisible" />
    </div>
  </div>
</template>

<style scoped>
/* Fixed to the viewport on its own: when requestFullscreen() is refused
   (iPhone Safari, WebViews), the view must still cover the editor instead of
   sitting as one more flex child of the layout. */
.subtitle-fullscreen {
  position: fixed;
  inset: 0;
  z-index: var(--z-fullscreen);
  background-color: var(--color-black);
  /* The stage sizes itself on this box (cqw/cqh): unlike vh, it excludes the
     area under Safari's toolbars. */
  container-type: size;
}

/* Holds everything that turns with the text. A separate element because the
   fullscreen element itself gets transform: none !important from the UA
   stylesheet (Android). Also the anchor of the controls and watermark. */
.subtitle-fullscreen__stage {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Phone left in portrait because the orientation lock failed (iPhone,
   Firefox Android): lay the stage out landscape, then turn it a quarter, in
   the same direction as lock("landscape"). The canvas measures its layout
   box, which ignores transforms, so it wraps lines on the long side. Once the
   screen really is landscape (lock succeeded, or the user turned the phone),
   the query no longer matches and nothing turns. */
@media (max-width: 767px) {
  @container (orientation: portrait) {
    .subtitle-fullscreen__stage {
      inset: auto;
      top: 50%;
      left: 50%;
      width: 100cqh;
      height: 100cqw;
      transform: translate(-50%, -50%) rotate(90deg);
    }
  }
}

/* Floats over the text, in the stage so it turns with it. */
.subtitle-fullscreen__controls {
  position: absolute;
  top: var(--spacing-md, 16px);
  right: var(--spacing-md, 16px);
  z-index: 1;
  display: flex;
  gap: var(--spacing-xs, 4px);
}

/* Own look rather than the ui Button: the stage is black whatever the
   theme, and the Button variants follow the theme. */
.transcript-ui-root .subtitle-fullscreen__control {
  /* Full reset (same convention as Button, EditableText, Tabs…): the
     previous partial reset (border/background only) left margin, padding,
     and appearance to whatever the host page's UA/global styles set. */
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: rgba(255, 255, 255, 0.1);
  color: var(--color-white);
  border-radius: var(--radius-md, 8px);
  cursor: pointer;
  transition: background-color var(--transition-duration) ease;
}

.transcript-ui-root .subtitle-fullscreen__control:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.transcript-ui-root .subtitle-fullscreen__control:not(:disabled):hover,
.transcript-ui-root .subtitle-fullscreen__control:focus-visible {
  background: rgba(255, 255, 255, 0.25);
  outline: 2px solid rgba(255, 255, 255, 0.5);
  outline-offset: 2px;
}

.subtitle-fullscreen__canvas {
  display: block;
  width: 100%;
  height: 100%;
  transition: transform 0.4s ease;
  transform-origin: center;
}

.subtitle-fullscreen__canvas--shrunk {
  transform: scale(0.85) translateY(-4%);
}

@media (prefers-reduced-motion: reduce) {
  .subtitle-fullscreen__control,
  .subtitle-fullscreen__canvas {
    transition: none;
  }
}
</style>
