<template>
  <div class="session-live-ng flex col flex1">
    <!-- Buying live minutes is the host's own UI (buy-live-pack): a modal on
         the classic app, a bottom sheet on the mobile app -->
    <SessionStatusBanner
      :websocketStatus="websocketInstance.state.status"
      :microphoneStatus="microphoneStatus"
      :liveCredit="liveCredit"
      :canBuyLivePack="canBuyLivePack"
      @buy-live-pack="$emit('buy-live-pack')"
      @retry-websocket="websocketInstance.retry()"
      @retry-microphone="$emit('retry-microphone')"
      @reconfigure-microphone="$emit('reconfigure-microphone')" />
    <linto-transcript-ui
      ref="editor"
      :locale="editorLocale"
      no-header
      no-verbatim
      :no-theme-toggle="noThemeToggle ? '' : null" />
  </div>
</template>

<script>
import { markRaw } from "vue"
import { sessionModelMixin } from "@/mixins/sessionModel.js"
import { liveCreditPollingMixin } from "@/mixins/liveCreditPolling.js"
import { livePackPurchaseMixin } from "@/mixins/livePackPurchase.js"
import sessionToEditorDocument from "@/tools/session/sessionToEditorDocument.js"
import processSessionCaptions from "@/tools/session/processSessionCaptions.js"
import {
  apiGetSessionChannelTurns,
  apiGetPublicSessionChannelTurns,
  apiPatchSession,
} from "@/api/studio-api/session.js"
import {
  createLivePlugin,
  createSubtitlePlugin,
  createNoticePlugin,
} from "@linto-ai/transcript-ui-webcomponent"
import computeSessionTurnUniqueId from "@/const/computeSessionTurnUniqueId"
import classifySessionTurn from "@/tools/session/classifySessionTurn"
import {
  computeTurnStartDate,
  computeTurnEndDate,
} from "@/tools/transcription/computeTurnTime.js"
import { getEnv } from "@/tools/getEnv"
import { readBrandColor } from "@/tools/readBrandColor"
import { bus } from "@/tools/eventBus.js"
import SessionStatusBanner from "@/components/molecules/SessionStatusBanner.vue"
import { customDebug } from "@/tools/customDebug"
import { computeLanguageCode } from "@/tools/computeLanguageCode.js"

const PAGE_SIZE = 50
const TRANSCRIPT_FONT_SIZE_KEY = "editor.transcriptFontSize"
const THEME_KEY = "editor.theme"
const PARTIALS_VISIBLE_KEY = "editor.partialsVisible"

// Same data-theme convention the app's own stylesheets already use.
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
}

// Dark is scoped to the live pages, so the document goes back to its default
// on the way out. Counted rather than cleared outright: the router creates the
// next view before destroying this one, so a live-to-live navigation would
// otherwise leave the page light after the new editor had already gone dark.
let liveEditorCount = 0

function clearTheme() {
  delete document.documentElement.dataset.theme
}

function readStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return stored === "dark" || stored === "light" ? stored : null
  } catch {
    return null
  }
}

function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // ignored on purpose, see above
  }
}

// Storage throws in a private window or with site data blocked, and a reading
// preference is never worth breaking the session for. The band is a sanity
// check on a value that anyone can edit by hand, not the slider's range —
// anything outside it falls back to the editor's default.
function readStoredTranscriptFontSize() {
  try {
    const stored = Number(localStorage.getItem(TRANSCRIPT_FONT_SIZE_KEY))
    const isSane = Number.isFinite(stored) && stored >= 10 && stored <= 40
    return isSane ? stored : null
  } catch {
    return null
  }
}

function storeTranscriptFontSize(fontSize) {
  try {
    localStorage.setItem(TRANSCRIPT_FONT_SIZE_KEY, String(fontSize))
  } catch {
    // ignored on purpose, see above
  }
}

// The user's own choice wins; the deployment only sets the default.
function readInitialPartialsVisible() {
  try {
    const stored = localStorage.getItem(PARTIALS_VISIBLE_KEY)
    if (stored === "true" || stored === "false") return stored === "true"
  } catch {
    // ignored on purpose, see above
  }
  return getEnv("VUE_APP_SHOW_PARTIALS") === "true"
}

function storePartialsVisible(visible) {
  try {
    localStorage.setItem(PARTIALS_VISIBLE_KEY, String(visible))
  } catch {
    // ignored on purpose, see above
  }
}

export default {
  mixins: [sessionModelMixin, liveCreditPollingMixin, livePackPurchaseMixin],
  components: { SessionStatusBanner },
  props: {
    session: { type: Object, required: true },
    initialChannelId: { type: [String, Number], default: null },
    websocketInstance: { type: Object, required: true },
    isFromPublicLink: { type: Boolean, default: false },
    currentOrganizationScope: { type: String, required: false, default: null },
    displaySubtitles: { type: Boolean, default: false },
    // Forwarded to the status banner; "idle" when the host has no microphone.
    microphoneStatus: { type: String, default: "idle" },
    // For a host whose chrome has no dark values (the mobile app): no
    // high-contrast switch, and the theme stored by another page of the same
    // site (a public link on desktop) is not applied. Sent to the editor as
    // an empty attribute, which the Vue 3 custom element reads as true (a
    // bound true would arrive as the string "true").
    noThemeToggle: { type: Boolean, default: false },
  },
  data() {
    return {
      livePlugin: null,
      core: null,
      offChannelChange: null,
      offScrollTop: null,
      offWatermarkDisplay: null,
      offWatermarkPin: null,
      offViewportChange: null,
      offSidebarOpen: null,
      offTranscriptFontSize: null,
      offPartialsVisible: null,
      offTheme: null,
      unwatchWatermarkHost: [],
      activeChannelIndex: null,
      historyOffset: 0,
      usePublicEndpoint: false,
      wakeLock: null,
      // Distinguishes the first connect from a reconnect in the isConnected
      // watcher: only a reconnect needs a content resync.
      wsWasConnected: false,
      debug: customDebug("vue:debug:SessionLiveNG"),
    }
  },
  computed: {
    // The session's organization, whose live credit runs (it may differ from
    // the page's: a quick session runs in its own organization)
    organizationId() {
      return this.session.organizationId
    },
    // The editor only knows bare languages: "en", not the app's "en-US".
    editorLocale() {
      return computeLanguageCode(this.$i18n.locale)
    },
    activeChannelObj() {
      return (
        this.session.channels?.find(
          (c) => String(c.id) === String(this.activeChannelIndex),
        ) ?? null
      )
    },
    hasDiarization() {
      return !!this.activeChannelObj?.diarization
    },
  },
  watch: {
    // A refetch of the session (start, clear, password) may bring a newer
    // organization notice.
    "session.organizationNotice"(content) {
      if (this.core?.notice) this.core.notice.content.value = content ?? ""
    },
    // Covers both the first connect (socket not ready at mount) and every
    // reconnect (isConnected goes false on disconnect); isConnected is kept
    // in sync with state.status by the ApiEventWebSocket state machine.
    "websocketInstance.state.isConnected"(connected) {
      if (!connected) return
      const isReconnect = this.wsWasConnected
      this.wsWasConnected = true
      this.subscribeToWebsocket()
      if (isReconnect) {
        this.resyncAfterReconnect()
      }
    },
  },
  mounted() {
    liveEditorCount++
    // setTimeout(() => {
    this.initEditor()
    this.aquireWakeLock()
    document.addEventListener("visibilitychange", this.renewWakeLock)
    bus.$on(
      `websocket/orga_${this.sessionOrganizationId}_session_cleared`,
      this.clear,
    )
    // }, 1000)
  },
  beforeDestroy() {
    if (--liveEditorCount === 0) clearTheme()
    this.offChannelChange?.()
    this.offScrollTop?.()
    this.offSubtitle?.()
    document.documentElement.style.removeProperty("--subtitle-reserve")
    this.offWatermarkDisplay?.()
    this.offWatermarkPin?.()
    this.offViewportChange?.()
    this.offSidebarOpen?.()
    this.offTranscriptFontSize?.()
    this.offPartialsVisible?.()
    this.offTheme?.()
    // The header outlives this component (the session may end while it is
    // open): tell it the editor's sidebar is gone rather than leaving it
    // with a button pointing at nothing.
    this.$emit("viewport-change", false)
    this.unwatchWatermarkHost.forEach((stop) => stop())
    this.websocketInstance.unSubscribeSessionRoom()
    this.releaseWakeLock()
    document.removeEventListener("visibilitychange", this.renewWakeLock)
    bus.$off(
      `websocket/orga_${this.sessionOrganizationId}_session_cleared`,
      this.clear,
    )
  },
  methods: {
    clear(sessionId) {
      if (sessionId != this.session.id) {
        return
      }

      const channel = this.core.activeChannel.value

      if (!channel) {
        return
      }

      this.historyOffset = 0
      channel.reset()
    },
    async renewWakeLock() {
      if (this.wakeLock) {
        await this.wakeLock.release()
      }
      await this.aquireWakeLock()
    },
    async aquireWakeLock() {
      try {
        this.wakeLock = await navigator.wakeLock.request("screen")
        this.wakeLock.addEventListener("release", () => {
          this.wakeLock = null
        })
      } catch (error) {
        console.warn("WakeLock error", error)
      }
    },
    async releaseWakeLock() {
      if (this.wakeLock) {
        await this.wakeLock.release()
      }
    },
    // The editor owns the switch; the app follows so its own chrome — the
    // layout, the header, the status banner — goes dark with it.
    followTheme(core) {
      const storedTheme = readStoredTheme()
      if (storedTheme !== null) core.theme.value = storedTheme
      applyTheme(core.theme.value)
      // Re-read after every theme switch: each theme declares its own primary
      core.primaryColor.value = readBrandColor() || null
      this.offTheme = core.on("theme:change", ({ theme }) => {
        applyTheme(theme)
        storeTheme(theme)
        core.primaryColor.value = readBrandColor() || null
      })
    },
    async initEditor() {
      const el = this.$refs.editor
      const { core } = el
      this.core = markRaw(core)

      // The editor's own sidebar has no opener here (no-header), so the host
      // header carries the button. Its breakpoint has to be the editor's
      // (767px), not the app's `isMobile` getter (1100px), or it would show
      // 300px too early and open a drawer that isn't mounted.
      // An event never covers "already true when subscribing", and there is
      // no crossing to report when the page opens on a phone: read it once,
      // then follow. `sidebar:open` too, since the drawer also closes on its
      // own (its close button, a channel change, leaving phone width).
      this.$emit("viewport-change", core.isMobile.value)
      this.offViewportChange = core.on("viewport:change", ({ isMobile }) =>
        this.$emit("viewport-change", isMobile),
      )
      this.offSidebarOpen = core.on("sidebar:open", ({ open }) =>
        this.$emit("sidebar-open", open),
      )

      // The editor holds no preferences of its own, so the reading size is
      // restored here and kept up to date from its own event.
      const storedFontSize = readStoredTranscriptFontSize()
      if (storedFontSize !== null)
        core.transcriptFontSize.value = storedFontSize
      this.offTranscriptFontSize = core.on(
        "transcript:fontSize",
        ({ fontSize }) => storeTranscriptFontSize(fontSize),
      )

      core.primaryColor.value = readBrandColor() || null
      if (!this.noThemeToggle) this.followTheme(core)

      this.livePlugin = createLivePlugin({
        tts: getEnv("VUE_APP_ENABLE_TTS") === "true",
        partialsVisible: readInitialPartialsVisible(),
      })
      core.use(this.livePlugin)
      this.offPartialsVisible = core.on("partials:visible", ({ visible }) =>
        storePartialsVisible(visible),
      )

      core.use(
        createSubtitlePlugin({
          isVisible: this.displaySubtitles,
          watermark: {
            display: this.displayWatermark,
            pinned: this.watermarkPinned,
            content: this.watermarkContent,
            frequency: this.watermarkFrequency,
            duration: this.watermarkDuration,
            tokens: {
              linto: { src: "/img/linto.svg", alt: "LinTO" },
              linagora: { src: "/img/linagora.png", alt: "Linagora" },
            },
            readonly: this.isFromPublicLink,
          },
        }),
      )
      core.use(
        createNoticePlugin({ content: this.session.organizationNotice ?? "" }),
      )
      if (!this.isFromPublicLink) {
        this.bindWatermarkSync()
      }

      const sessionForDoc = {
        ...this.session,
        channels: this.session.channels.map((ch) => ({
          ...ch,
          closedCaptions: [],
          translatedCaptions: [],
        })),
      }
      // The subtitle banner is position:fixed at the viewport bottom and overlaps
      // the bottom of the app. Reserve space via a root CSS variable consumed by
      // #app-view so the whole layout (editor + sidebar) clears the banner.
      // Subscribe before setDocument: the banner mounts (and emits on mount) as
      // soon as channels are populated by setDocument, so the listener must
      // already be registered to catch the initial emit.
      this.offSubtitle = core.on("subtitle:visible", ({ visible, height }) => {
        document.documentElement.style.setProperty(
          "--subtitle-reserve",
          (visible ? height : 0) + "px",
        )
      })

      const doc = sessionToEditorDocument(sessionForDoc)
      core.setDocument(doc)

      // Apply before the channel:change listener is registered so the
      // initial selection does not trigger a channel reset and refetch.
      const initialId =
        this.initialChannelId != null ? String(this.initialChannelId) : null
      if (initialId && core.channels.has(initialId)) {
        core.setActiveChannel(initialId)
      }

      this.activeChannelIndex = this.core?.activeChannelId.value ?? null

      await this.fetchTurnsPage()

      this.offScrollTop = core.on("scroll:top", () => this.fetchTurnsPage())

      this.offChannelChange = core.on("channel:change", ({ channelId }) => {
        this.debug("Change channel", channelId)
        this.activeChannelIndex = channelId
        this.historyOffset = 0

        const channel = this.core.channels.get(channelId)
        if (channel) {
          channel.reset()
        }

        this.subscribeToWebsocket()
        this.fetchTurnsPage()
      })

      if (this.websocketInstance.state.isConnected) {
        this.wsWasConnected = true
        this.subscribeToWebsocket()
      }
    },

    // Finals emitted while the socket was down are lost (the server does not
    // replay missed room events): reset the channel and reload the latest
    // page — same pattern as channel:change and clear().
    resyncAfterReconnect() {
      const channel = this.core?.activeChannel?.value
      if (!channel) {
        return
      }
      this.historyOffset = 0
      // Explicit: the user may have scrolled to the very top before the
      // outage, and fetchTurnsPage early-returns when hasMoreHistory is off.
      channel.hasMoreHistory.value = true
      channel.reset()
      this.fetchTurnsPage()
    },

    async fetchTurnsPage() {
      const channel = this.core.activeChannel.value
      if (channel.isLoadingHistory.value) return
      if (!channel.hasMoreHistory.value) return

      channel.isLoadingHistory.value = true

      try {
        const paginationParams = {
          limit: PAGE_SIZE,
          offset: this.historyOffset,
        }
        let res = null

        if (this.isFromPublicLink || this.usePublicEndpoint) {
          res = await apiGetPublicSessionChannelTurns(
            this.session.id,
            this.activeChannelIndex,
            paginationParams,
          )
        } else {
          res = await apiGetSessionChannelTurns(
            this.sessionOrganizationId,
            this.session.id,
            this.activeChannelIndex,
            paginationParams,
          )

          if (!res || res.status === "error") {
            this.usePublicEndpoint = true
            res = await apiGetPublicSessionChannelTurns(
              this.session.id,
              this.activeChannelIndex,
              paginationParams,
            )
          }
        }

        const closedCaptions = res?.data?.closedCaptions ?? []
        const translatedCaptions = res?.data?.translatedCaptions ?? {}
        const total = res?.data?.totalClosedCaptions ?? 0
        if (closedCaptions.length === 0) {
          channel.hasMoreHistory.value = false
          return
        }

        const events = processSessionCaptions({
          closedCaptions,
          translatedCaptions,
          diarization: this.hasDiarization,
          defaultLanguage: this.activeChannelObj?.languages?.[0] ?? "*",
        })
        if (events.length > 0) {
          this.core.live.prependFinalBatch(events, this.activeChannelIndex)
        }

        this.historyOffset += closedCaptions.length

        if (this.historyOffset >= total) {
          channel.hasMoreHistory.value = false
        }
      } catch (err) {
        console.error("[SessionLiveNG] Error fetching turns", err)
      } finally {
        channel.isLoadingHistory.value = false
      }
    },

    subscribeToWebsocket() {
      this.websocketInstance.subscribeSessionRoom(
        this.session.id,
        this.activeChannelIndex,
        this.onPartial,
        this.onFinal,
        this.onTranslation,
      )
    },

    onPartial(content) {
      const type = classifySessionTurn(content, this.hasDiarization)
      if (type !== "original") return

      this.core.live.onPartial(
        {
          text: content.text,
          turnId: computeSessionTurnUniqueId(content),
          language: content.lang,
        },
        this.activeChannelIndex,
      )
    },

    onFinal(content) {
      const type = classifySessionTurn(content, this.hasDiarization)
      if (type !== "original") return

      const activeChannel = this.core.activeChannel.value

      const baseTurn = {
        turnId: computeSessionTurnUniqueId(content),
        speakerId: content.locutor ?? null,
        speakerDefined: content.locutorDefined,
        words: [],
        startDate: computeTurnStartDate(content),
        endDate: computeTurnEndDate(content),
        language:
          content.lang ?? activeChannel.sourceTranslation.languages[0] ?? "*",
      }

      this.core.live.onFinal(
        { ...baseTurn, text: content.text },
        this.activeChannelIndex,
      )
    },

    onTranslation(content) {
      this.core.live.onTranslation({
        turnId: computeSessionTurnUniqueId(content),
        language: content.targetLang,
        sourceLanguage: content.sourceLang,
        text: content.text,
        final: content.final,
        startDate: computeTurnStartDate(content),
        endDate: computeTurnEndDate(content),
        speakerId: content.locutor,
        speakerDefined: content.locutorDefined,
      })
    },

    showMobileSubtitles() {
      this.core.subtitle.enterFullscreen()
    },

    toggleSidebar() {
      this.core.setSidebarOpen(!this.core.sidebarOpen.value)
    },

    showNotice() {
      this.core.notice.open()
    },

    async patchWatermark(settings) {
      const next = {
        display: settings.display,
        pinned: settings.pinned,
        content: settings.content,
        frequency: settings.frequency,
        duration: settings.duration,
      }
      const req = await apiPatchSession(
        this.currentOrganizationScope,
        this.session.id,
        {
          meta: { ...this.session.meta, "@watermark": next },
        },
      )
      if (req?.status === "error") {
        console.error("[SessionLiveNG] watermark PATCH failed", req)
        return
      }
      this.$store.dispatch("sessions/updateOrCreateSession", {
        id: this.session.id,
        meta: { ...this.session.meta, "@watermark": next },
      })
    },

    bindWatermarkSync() {
      const wm = this.core.subtitle?.watermark
      if (!wm) return

      const patchAll = (overrides = {}) =>
        this.patchWatermark({
          display: wm.display.value,
          pinned: wm.pinned.value,
          content: wm.content.value,
          frequency: wm.frequency.value,
          duration: wm.duration.value,
          ...overrides,
        })

      this.offWatermarkDisplay = this.core.on(
        "watermark:display",
        ({ display }) => {
          if (this.displayWatermark === display) return
          patchAll({ display })
        },
      )
      this.offWatermarkPin = this.core.on("watermark:pin", ({ pinned }) => {
        if (this.watermarkPinned === pinned) return
        patchAll({ pinned })
      })

      this.unwatchWatermarkHost = [
        this.$watch("displayWatermark", (v) => {
          wm.display.value = v
        }),
        this.$watch("watermarkPinned", (v) => {
          wm.pinned.value = v
        }),
        this.$watch("watermarkContent", (v) => {
          wm.content.value = v
        }),
        this.$watch("watermarkFrequency", (v) => {
          wm.frequency.value = v
        }),
        this.$watch("watermarkDuration", (v) => {
          wm.duration.value = v
        }),
      ]
    },
  },
}
</script>

<style scoped>
.session-live-ng {
  min-height: 0;
}

linto-transcript-ui {
  display: block;
  flex: 1;
  min-height: 0;

  /* Map host theme variables to editor tokens */
  --color-primary: var(--primary-color);
  --color-primary-hover: var(--primary-color);
  --color-background: var(--background-app);
  --color-surface: var(--background-primary);
  --color-surface-hover: var(--neutral-20);
  --color-text-primary: var(--text-primary);
  --color-text-secondary: var(--text-secondary);
  --color-text-muted: var(--neutral-60);
  --color-border: var(--neutral-30);
  --color-border-light: var(--neutral-20);
}
</style>
