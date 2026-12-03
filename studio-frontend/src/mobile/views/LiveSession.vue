<template>
  <div class="m-page m-live-session">
    <header class="m-live-session__bar">
      <router-link
        :to="{ name: 'home' }"
        class="m-live-session__back"
        :aria-label="$t('mobile.common.back')">
        <PhIcon name="caret-left" size="md" />
      </router-link>
      <span class="m-live-session__chip">
        <span class="m-live-session__dot"></span>
        <span class="m-live-session__chip-label">
          {{ $t("mobile.live.on_air") }}
        </span>
      </span>
      <span class="m-grow"></span>
      <!-- No accessibility mode in the mobile app: its own shell has no dark
           values, so opening the editor's sidebar would offer a high-contrast
           switch that darkens the transcript inside a light bar. The wiring
           below stays in place — uncomment when the shell follows.
      <Button
        variant="transparent"
        v-if="editorIsMobile"
        icon="sidebar-simple"
        :aria-label="$t('mobile.live.settings')"
        :aria-expanded="String(editorSidebarOpen)"
        @click="toggleEditorSidebar" />
      -->
      <Button
        v-if="!isVisio"
        variant="transparent"
        :icon="wantsRecording ? 'microphone' : 'microphone-slash'"
        :aria-label="
          wantsRecording ? $t('mobile.live.mute') : $t('mobile.live.unmute')
        "
        @click="toggleMute" />
      <Button
        variant="primary"
        intent="destructive"
        :label="$t('mobile.live.end')"
        @click="endSheetOpen = true" />
    </header>

    <p v-if="!session || !editorReady" class="m-muted m-live-session__state">
      {{ $t("mobile.common.loading") }}
    </p>
    <div v-else class="m-live-session__body">
      <SessionLiveNG
        ref="sessionLiveNG"
        :session="session"
        :websocket-instance="socket"
        :current-organization-scope="organizationId"
        :microphone-status="displayedMicrophoneStatus"
        no-theme-toggle
        @retry-microphone="retryAudioConnection"
        @reconfigure-microphone="restartMicrophone"
        @buy-live-pack="offerLivePackPurchase"
        @viewport-change="editorIsMobile = $event"
        @sidebar-open="editorSidebarOpen = $event" />
    </div>

    <BottomSheet
      :value="isLivePackPurchaseOpen"
      :title="$t('mobile.live.recharge_title')"
      @input="onPackSheetInput">
      <LivePackPurchaseForm
        :packs="livePacks"
        :buying="buyingPack"
        @buy="buyLivePackDuringLive" />
    </BottomSheet>

    <EndLiveSheet
      v-model="endSheetOpen"
      :default-name="defaultName"
      :busy="ending"
      @confirm="endLive" />
  </div>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import SessionLiveNG from "@/components/SessionLiveNG.vue"
import EndLiveSheet from "@/mobile/components/live/EndLiveSheet.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import LivePackPurchaseForm from "@/mobile/components/live/LivePackPurchaseForm.vue"
import { liveSessionMixin } from "@/mobile/mixins/liveSession.js"
import { IS_NATIVE_APP } from "@/mobile/const/appTarget.js"

// The live session inside the app: the same live editor component as the
// classic quick meeting (captions, translations, wake lock), the shared
// microphone streaming mixin, and a mobile bar with mute and end.
export default {
  name: "MobileLiveSession",
  components: {
    PhIcon,
    SessionLiveNG,
    EndLiveSheet,
    BottomSheet,
    LivePackPurchaseForm,
  },
  mixins: [liveSessionMixin],
  data() {
    return {
      // Both pushed by the editor. <linto-transcript-ui> is mounted with no-header
      // here, so its sidebar — subtitles, voice playback, live settings,
      // speakers — has no opener of its own and this bar carries it.
      // editorIsMobile is always true on a phone, but it also says the
      // editor is mounted: this bar shows while the session is still
      // loading, and the button must not appear before it can work.
      editorIsMobile: false,
      editorSidebarOpen: false,
    }
  },
  computed: {
    // No microphone on a videoconference: idle, as on the desktop visio page
    displayedMicrophoneStatus() {
      return this.isVisio ? "idle" : this.microphoneStatus
    },
  },
  methods: {
    toggleEditorSidebar() {
      this.$refs.sessionLiveNG.toggleSidebar()
    },
    // The catalog is loaded when asked for, and the live only paused
    // (quickSessionPauseMixin) when there is a pack to show: an admin of an
    // organization without live packs is told so, the live goes on. The
    // native app sells nothing: it says who can top up.
    async offerLivePackPurchase() {
      await this.loadLivePacks()
      switch (true) {
        case IS_NATIVE_APP:
          this.$store.dispatch("system/showInfo", this.liveRechargeHint)
          break
        case !this.canBuyLivePack:
          this.$store.dispatch(
            "system/showError",
            this.$t("mobile.live.no_pack_available"),
          )
          break
        // The bot keeps transcribing the videoconference meanwhile, as on
        // desktop: no microphone to mute, no session to pause.
        case this.isVisio:
          this.isLivePackPurchaseOpen = true
          break
        default:
          this.openLivePackPurchase()
      }
    },
    // Closed on the way to the payment page: the purchase decides (see
    // buyLivePackDuringLive)
    onPackSheetInput(isOpen) {
      if (isOpen) return
      if (this.buyingPack) this.isLivePackPurchaseOpen = false
      else this.cancelLivePackPurchase()
    },
    // The payment page is left with the live paused: back from it, the page
    // reloads and the microphone restarts once the pack is credited. Still
    // here after the call (no payment page, or back from it through the
    // browser history) with the sheet closed: the purchase was dropped.
    async buyLivePackDuringLive(packKey) {
      await this.buyLivePack(packKey)
      if (!this.isLivePackPurchaseOpen) this.cancelLivePackPurchase()
    },
  },
}
</script>

<style scoped>
.m-live-session {
  max-width: none;
  height: 100dvh;
}

.m-live-session__bar {
  height: var(--m-header-height);
  display: flex;
  align-items: center;
  gap: var(--m-space-2);
  padding: 0 var(--m-space-2);
  flex-shrink: 0;
}

.m-live-session__back {
  width: var(--m-tap);
  height: var(--m-tap);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--m-text);
}

/* Six controls in this bar since the sidebar button joined: without these,
   flexbox takes the missing width out of whatever shrinks, and in French the
   chip wrapped to two lines while the 44px tap targets dropped to 36px on a
   360px phone. Nothing shrinks now — the narrow branch below frees the room
   instead. */
.m-live-session__bar > * {
  flex-shrink: 0;
}

.m-live-session__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--m-space-1);
  padding: 4px var(--m-space-2);
  border-radius: var(--m-radius-round);
  background: var(--m-danger-soft);
  color: var(--m-danger);
  font-size: var(--m-font-size-sm);
  font-weight: 600;
  white-space: nowrap;
}

.m-live-session__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}

/* Below ~375px the six controls no longer fit in French (they need 367px of
   a 304px content box). The chip gives up its label — the red dot still says
   "recording", and the text stays for screen readers, same treatment as
   .m-visually-hidden. */
@media (max-width: 374px) {
  .m-live-session__chip {
    gap: 0;
    padding: 4px 6px;
  }

  .m-live-session__chip-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  .m-live-session__dot {
    width: 10px;
    height: 10px;
  }
}

.m-live-session__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.m-live-session__body :deep(.session-live-ng) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.m-live-session__body :deep(linto-transcript-ui) {
  --color-primary: var(--m-primary);
  --color-background: var(--m-bg);
  --color-surface: var(--m-surface);
  --color-text-primary: var(--m-text);
  --color-border: var(--m-border);
}

.m-live-session__state {
  text-align: center;
  padding: var(--m-space-6);
}
</style>
