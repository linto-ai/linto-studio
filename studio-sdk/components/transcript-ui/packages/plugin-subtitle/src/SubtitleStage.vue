<script setup lang="ts">
import { computed, useTemplateRef } from "vue"
import { useCore } from "@linto-ai/transcript-ui-core"
import { useSubtitleScroller } from "./useSubtitleScroller"
import { useWatermarkCycle } from "./useWatermarkCycle"
import SubtitleWatermark from "./SubtitleWatermark.vue"

// The black area the subtitles scroll in, with its watermark. Fills its
// parent: the banner gives it two lines of height, the detached window all
// of its own.
const core = useCore()
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas")

const fontSize = computed(() => core.subtitle?.fontSize.value ?? 40)
const lineHeight = computed(() => 1.2 * fontSize.value)

useSubtitleScroller({
  canvasRef,
  fontSize,
  lineHeight,
})

const { visible: watermarkVisible } = useWatermarkCycle(core.subtitle?.watermark)
</script>

<template>
  <div class="subtitle-stage">
    <canvas
      ref="canvas"
      class="subtitle-stage__canvas"
      :class="{ 'subtitle-stage__canvas--shrunk': watermarkVisible }"></canvas>
    <SubtitleWatermark :visible="watermarkVisible" />
  </div>
</template>

<style scoped>
/* Clips the shrunk canvas and anchors the watermark. */
.subtitle-stage {
  position: relative;
  background-color: var(--color-black);
  overflow: hidden;
}

.subtitle-stage__canvas {
  display: block;
  width: 100%;
  height: 100%;
  transition: transform 0.4s ease;
  transform-origin: top center;
}

.subtitle-stage__canvas--shrunk {
  transform: scale(0.8) translateY(-8%);
}

@media (prefers-reduced-motion: reduce) {
  .subtitle-stage__canvas {
    transition: none;
  }
}
</style>
