<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue"
import { useCore } from "@linto-ai/transcript-ui-core"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import SubtitleBannerBar from "./SubtitleBannerBar.vue"
import SubtitleStage from "./SubtitleStage.vue"

const core = useCore()
const { t } = useI18n()
const bannerRef = useTemplateRef<HTMLElement>("banner")
const titleId = useId()

const fontSize = computed(() => core.subtitle?.fontSize.value ?? 40)
const stageHeight = computed(() => 2.4 * fontSize.value)
const canDetach = core.subtitle?.canDetach ?? false
const isDetached = computed(() => !!core.subtitle?.detachedWindow.value)

const watermark = core.subtitle?.watermark
const showWatermarkSettings = !!watermark && !watermark.readonly
const watermarkDisplay = computed(() => watermark?.display.value ?? false)
const watermarkPinned = computed(() => watermark?.pinned.value ?? false)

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
    <!-- detach is called synchronously from the click: the browser only
         opens the picture-in-picture window during its user activation. -->
    <SubtitleBannerBar
      :title-id="titleId"
      :font-size="fontSize"
      :watermark-display="watermarkDisplay"
      :watermark-pinned="watermarkPinned"
      :show-watermark-settings="showWatermarkSettings"
      :can-detach="canDetach"
      :detached="isDetached"
      @update:font-size="core.subtitle?.setFontSize($event)"
      @update:watermark-display="setWatermarkDisplay"
      @update:watermark-pinned="setWatermarkPinned"
      @detach="core.subtitle?.detach()"
      @attach="core.subtitle?.attach()"
      @fullscreen="core.subtitle?.enterFullscreen()" />
    <p
      v-if="isDetached"
      class="subtitle-banner__detached"
      role="status"
      :style="{ height: stageHeight + 'px' }">
      {{ t("subtitle.detached") }}
    </p>
    <SubtitleStage
      v-else
      class="subtitle-banner__stage"
      :style="{ height: stageHeight + 'px' }" />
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

.subtitle-banner__stage {
  flex-shrink: 0;
}

.subtitle-banner__detached {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin: 0;
  background-color: var(--color-black);
  color: var(--color-white);
  font-size: var(--font-size-sm);
}
</style>
