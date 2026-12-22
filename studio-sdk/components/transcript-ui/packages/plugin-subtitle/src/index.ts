import { readonly, ref, watch } from "vue"
import type {
  Core,
  CorePlugin,
  SubtitlePluginApi,
  WatermarkPluginApi,
  WatermarkToken,
} from "@linto-ai/transcript-ui-core"
import SubtitleBanner from "./SubtitleBanner.vue"
import SubtitleFullscreen from "./SubtitleFullscreen.vue"
import SubtitlePip from "./SubtitlePip.vue"
import { SubtitlePipWindow } from "./SubtitlePipWindow"

export type { SubtitlePluginApi, WatermarkPluginApi, WatermarkToken }
export { SubtitleBanner, SubtitleFullscreen, SubtitlePip }

export interface WatermarkOptions {
  display?: boolean
  pinned?: boolean
  content?: string
  frequency?: number
  duration?: number
  tokens?: Record<string, WatermarkToken>
  readonly?: boolean
}

export interface SubtitlePluginOptions {
  fontSize?: number
  isVisible?: boolean
  watermark?: WatermarkOptions
}

const MIN_FONT_SIZE = 20
const MAX_FONT_SIZE = 80
// Chrome counts its own title bar (about 56 px on Linux) in the requested
// height, and refuses any resize without a click: ask for a little more.
const PIP_TITLE_BAR_ALLOWANCE = 60

export function createSubtitlePlugin(
  options: SubtitlePluginOptions = {},
): CorePlugin {
  return {
    name: "subtitle",
    components: {
      subtitleBanner: SubtitleBanner,
      subtitleFullscreen: SubtitleFullscreen,
      subtitlePip: SubtitlePip,
    },

    install(core: Core) {
      const fontSize = ref(options.fontSize ?? 40)
      const isVisible = ref(options.isVisible ?? false)
      const isFullscreen = ref(false)
      const pipWindow = new SubtitlePipWindow()

      let watermark: WatermarkPluginApi | undefined
      const unwatchers: Array<() => void> = []
      if (options.watermark) {
        const w = options.watermark
        watermark = {
          display: ref(w.display ?? false),
          pinned: ref(w.pinned ?? false),
          content: ref(w.content ?? ""),
          frequency: ref(w.frequency ?? 30),
          duration: ref(w.duration ?? 5),
          tokens: ref(w.tokens ?? {}),
          readonly: w.readonly ?? false,
        }
        unwatchers.push(
          watch(watermark.display, (display) =>
            core.emit("watermark:display", { display }),
          ),
          watch(watermark.pinned, (pinned) =>
            core.emit("watermark:pin", { pinned }),
          ),
        )
      }

      const api: SubtitlePluginApi = {
        fontSize: readonly(fontSize),
        setFontSize(size: number) {
          fontSize.value = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size))
        },
        isVisible: readonly(isVisible),
        setVisible(visible: boolean) {
          isVisible.value = visible
          if (!visible) pipWindow.close()
        },
        isFullscreen: readonly(isFullscreen),
        // Fullscreen and the detached window never coexist.
        enterFullscreen() {
          pipWindow.close()
          isFullscreen.value = true
        },
        exitFullscreen() {
          isFullscreen.value = false
        },
        canDetach: SubtitlePipWindow.isSupported(),
        detachedWindow: pipWindow.window,
        detach() {
          isFullscreen.value = false
          // As wide as the screen (the browser caps it, 1366 px on a 1920
          // px screen), as high as the banner's stage (two lines).
          return pipWindow.open({
            width: window.screen.availWidth,
            height: Math.round(2.4 * fontSize.value) + PIP_TITLE_BAR_ALLOWANCE,
          })
        },
        attach() {
          pipWindow.close()
        },
        watermark,
      }

      core.subtitle = api

      return () => {
        isVisible.value = false
        isFullscreen.value = false
        pipWindow.close()
        unwatchers.forEach((stop) => stop())
        core.subtitle = undefined
      }
    },
  }
}
