<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue"
import { useCore } from "@linto-ai/transcript-ui-core"
import { useSubtitleScroller } from "./useSubtitleScroller"
import { useWatermarkCycle } from "./useWatermarkCycle"
import SubtitleBannerBar from "./SubtitleBannerBar.vue"
import SubtitleWatermark from "./SubtitleWatermark.vue"

const core = useCore()
const bannerRef = useTemplateRef<HTMLElement>("banner")
const canvasRef = useTemplateRef<HTMLCanvasElement>("canvas")
const titleId = useId()

const fontSize = computed(() => core.subtitle?.fontSize.value ?? 40)
const lineHeight = computed(() => 1.2 * fontSize.value)
const canvasHeight = computed(() => 2.4 * fontSize.value)

const watermark = core.subtitle?.watermark
const showWatermarkSettings = !!watermark && !watermark.readonly
const watermarkDisplay = computed(() => watermark?.display.value ?? false)
const watermarkPinned = computed(() => watermark?.pinned.value ?? false)

useSubtitleScroller({
  canvasRef,
  fontSize,
  lineHeight,
})

const { visible: watermarkVisible } = useWatermarkCycle(watermark)

function setWatermarkDisplay(display: boolean): void {
  if (watermark) watermark.display.value = display
}

function setWatermarkPinned(pinned: boolean): void {
  if (watermark) watermark.pinned.value = pinned
}

// The v-if in Layout mounts this component exactly when the fixed banner
// occupies the bottom of the viewport. Notify the consumer of its height so
// it can reserve space (e.g. padding-bottom) and avoid content being hidden
// behind the banner. Measured rather than computed: the title bar's height
// comes from its own content.
const resizeObserver = new ResizeObserver(() => {
  if (!bannerRef.value) return
  core.emit("subtitle:visible", {
    visible: true,
    height: bannerRef.value.offsetHeight,
  })
})

onMounted(() => {
  if (bannerRef.value) resizeObserver.observe(bannerRef.value)
})

onBeforeUnmount(() => {
  resizeObserver.disconnect()
  core.emit("subtitle:visible", { visible: false, height: 0 })
})
</script>

<template>
  <section ref="banner" class="subtitle-banner" :aria-labelledby="titleId">
    <SubtitleBannerBar
      :title-id="titleId"
      :font-size="fontSize"
      :watermark-display="watermarkDisplay"
      :watermark-pinned="watermarkPinned"
      :show-watermark-settings="showWatermarkSettings"
      @update:font-size="core.subtitle?.setFontSize($event)"
      @update:watermark-display="setWatermarkDisplay"
      @update:watermark-pinned="setWatermarkPinned"
      @fullscreen="core.subtitle?.enterFullscreen()" />
    <div
      class="subtitle-banner__stage"
      :style="{ height: canvasHeight + 'px' }">
      <canvas
        ref="canvas"
        class="subtitle-canvas"
        :class="{ 'subtitle-canvas--shrunk': watermarkVisible }"></canvas>
      <SubtitleWatermark :visible="watermarkVisible" />
    </div>
  </section>
</template>

<style scoped>
.subtitle-banner {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  z-index: 1001;
}

/* Clips the shrunk canvas; kept off the banner itself so the options
   popover can open above the bar. Anchors the watermark. */
.subtitle-banner__stage {
  position: relative;
  flex-shrink: 0;
  background-color: var(--color-black);
  overflow: hidden;
}

.subtitle-canvas {
  display: block;
  width: 100%;
  height: 100%;
  transition: transform 0.4s ease;
  transform-origin: top center;
}

.subtitle-canvas--shrunk {
  transform: scale(0.8) translateY(-8%);
}

@media (prefers-reduced-motion: reduce) {
  .subtitle-canvas {
    transition: none;
  }
}
</style>
