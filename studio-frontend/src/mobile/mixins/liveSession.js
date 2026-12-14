import { mapGetters } from "vuex"
import { sessionMicrophoneMixin } from "@/mixins/sessionMicrophone.js"
import { quickSessionPauseMixin } from "@/mixins/quickSessionPause.js"
import {
  connectRealtime,
  realtimeSocket,
} from "@/mobile/services/realtime/mediaUpdates.js"
import { loadEditor } from "@/mobile/services/editor/loadEditor.js"
import { buildRecordingName } from "@/mobile/tools/buildRecordingName.js"
import { liveCreditMixin } from "@/mobile/mixins/liveCredit.js"
import { isLiveCreditBelowAdmission } from "@/tools/billing/isLiveCreditBelowAdmission"
import { readMicrophonePreference } from "@/api/localStorage/microphonePreference.js"

// Lifecycle of the live page: load the running quick session, stream the
// microphone to its first channel, end it into a conversation.
export const liveSessionMixin = {
  mixins: [sessionMicrophoneMixin, quickSessionPauseMixin, liveCreditMixin],
  data() {
    return {
      socket: realtimeSocket,
      deviceId: readMicrophonePreference(),
      editorReady: false,
      endSheetOpen: false,
      ending: false,
    }
  },
  computed: {
    ...mapGetters("quickSession", {
      session: "quickSession",
      quickSessionBot: "quickSessionBot",
    }),
    // A videoconference started on desktop: its bot sends the audio, the
    // phone only shows the transcript and never opens its microphone.
    isVisio() {
      return this.quickSessionBot !== null
    },
    // The quick session's own organization: it may run in another
    // organization than the workspace shown.
    sessionOrganizationId() {
      return this.session?.organizationId ?? null
    },
    // The organization liveCreditMixin buys live minutes for
    liveOrganizationId() {
      return this.sessionOrganizationId
    },
    channel() {
      return this.session?.channels?.[0] ?? null
    },
    defaultName() {
      return buildRecordingName(
        new Date(),
        this.$i18n.locale,
        this.$t("mobile.live.default_name"),
      )
    },
  },
  async created() {
    // The live component mounts <linto-transcript-ui> synchronously: the custom
    // element must be registered before it renders.
    await Promise.all([loadEditor(), connectRealtime()])
    this.editorReady = true
    await this.$store.dispatch("quickSession/loadQuickSession")
    if (!this.session) {
      this.$router.replace({ name: "live" })
      return
    }
    this.socket.subscribeSessionsUpdate(this.sessionOrganizationId)
    // Back from a pack payment, the live is paused (quickSessionPauseMixin)
    // and the server refuses to resume it until the webhook credits the
    // pack: the microphone, which resumes it, waits for the credit.
    await this.consumeCreditsCheckoutReturn(
      (live) => !isLiveCreditBelowAdmission(live),
    )
    if (this._isDestroyed || this.isVisio) return
    this.startMicrophoneStream()
  },
  beforeDestroy() {
    this.socket.unSubscribeSessionsUpdate?.()
  },
  watch: {
    // Ended elsewhere (desktop, backoffice, server): the microphone already
    // stopped (sessionMicrophoneMixin); leave the page as endLive does.
    "session.status"(status) {
      if (status !== "terminated" || this.ending) return
      this.$store.commit("quickSession/clearQuickSession")
      this.$store.dispatch("system/showInfo", this.$t("mobile.live.stopped"))
      this.$router.replace({ name: "media" })
    },
  },
  methods: {
    startMicrophoneStream() {
      this.initMicrophone()
      this.setupRecording(this.channel)
    },
    restartMicrophone() {
      this.startMicrophoneStream()
    },
    toggleMute() {
      if (this.wantsRecording) this.pauseMicrophone()
      else this.startMicrophone()
    },
    async endLive(name) {
      this.ending = true
      this.pauseMicrophone()
      const isStopped = await this.$store.dispatch(
        "quickSession/saveQuickSession",
        name,
      )
      this.ending = false
      if (!isStopped) {
        this.$store.dispatch(
          "system/showError",
          this.$t("mobile.live.stop_failed"),
        )
        return
      }
      this.endSheetOpen = false
      this.$store.dispatch("system/showSuccess", this.$t("mobile.live.stopped"))
      this.$router.replace({ name: "media" })
    },
  },
}
