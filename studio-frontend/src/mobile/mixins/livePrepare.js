import { mapGetters } from "vuex"
import {
  loadLiveProfiles,
  startLiveSession,
} from "@/mobile/services/live/liveSession.js"
import { buildLiveChannel } from "@/mobile/tools/buildLiveChannel.js"
import { listProfileTranslations } from "@/mobile/tools/listProfileTranslations.js"
import { suggestTranslationTargets } from "@/mobile/tools/suggestTranslationTargets.js"
import { buildRecordingName } from "@/mobile/tools/buildRecordingName.js"
import { refreshLiveCredit } from "@/mobile/services/billing/refreshLiveCredit.js"

// State of the live preparation page: profiles, the running session if
// any, the user's choices, and the start/stop calls. The live page itself
// is the in-app LiveSession view.
export const livePrepareMixin = {
  data() {
    return {
      loading: true,
      profiles: [],
      profileId: null,
      translations: [],
      keepAudio: true,
      diarization: false,
      starting: false,
      stopping: false,
      failed: false,
    }
  },
  computed: {
    // The user's quick session, whatever its organization or source
    ...mapGetters("quickSession", { runningSession: "runningQuickSession" }),
    // A new live starts in the active workspace
    liveOrganizationId() {
      return this.$store.getters["mobileWorkspace/activeOrganizationId"]
    },
    profile() {
      return this.profiles.find((item) => item.id === this.profileId) ?? null
    },
    translationOptions() {
      return listProfileTranslations(this.profile, this.$i18n.locale)
    },
    translationSuggestions() {
      return suggestTranslationTargets(this.profile, this.translationOptions)
    },
    supportsDiarization() {
      return !!this.profile?.config?.hasDiarization
    },
  },
  watch: {
    profileId() {
      this.translations = []
      this.diarization = false
    },
  },
  async created() {
    const [profiles] = await Promise.all([
      loadLiveProfiles(this.liveOrganizationId),
      this.$store.dispatch("quickSession/loadQuickSession"),
    ])
    this.profiles = profiles
    this.profileId = profiles[0]?.id ?? null
    this.loading = false
  },
  methods: {
    async start() {
      this.starting = true
      this.failed = false
      const channel = buildLiveChannel({
        profile: this.profile,
        translations: this.translations,
        keepAudio: this.keepAudio,
        diarization: this.diarization && this.supportsDiarization,
      })
      const result = await startLiveSession(this.liveOrganizationId, channel)
      this.starting = false
      if (!result.ok) {
        this.failed = true
        // A refusal for lack of credit turns the page into the pack purchase
        refreshLiveCredit(this.$store, this.liveOrganizationId)
        return
      }
      this.openLivePage()
    },
    openLivePage() {
      this.$router.push({ name: "live-session" })
    },
    async stopRunning() {
      this.stopping = true
      const name = buildRecordingName(
        new Date(),
        this.$i18n.locale,
        this.$t("mobile.live.default_name"),
      )
      const isStopped = await this.$store.dispatch(
        "quickSession/saveQuickSession",
        name,
      )
      this.stopping = false
      if (isStopped) {
        this.$store.dispatch(
          "system/showSuccess",
          this.$t("mobile.live.stopped"),
        )
      } else {
        this.$store.dispatch(
          "system/showError",
          this.$t("mobile.live.stop_failed"),
        )
      }
    },
  },
}
