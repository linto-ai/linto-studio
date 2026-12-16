import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"
import { QUICK_SESSION_VISIBILITIES } from "@/const/sessionVisibility.js"

const POLL_INTERVAL_MS = 60 * 1000

// Keeps the org's live credit fresh while a live is displayed, so the view
// can warn before the server cuts the live for lack of credit. For now the
// source is a usage fetch every minute (the server debits once a minute);
// a pushed event can replace it later without touching the consumers, which
// only read `liveCredit`.
// The credit is the session's organization's: the host declares
// `organizationId` (see organizationStoreMixin) returning it. Expects the
// host component to have `session` and `isFromPublicLink` props.
export const liveCreditPollingMixin = {
  mixins: [organizationStoreMixin],
  computed: {
    // Only the org's own members watch its credit: a public viewer has no
    // access to it. Only a microphone or visio session (quick session
    // visibility, shared or not) spends live credit, the Sessions mode never
    // does (SPEC-SAAS §1.2).
    isLiveCreditWatched() {
      return (
        this.$store.getters["apiStatus/isSaas"] &&
        !this.isFromPublicLink &&
        this.isLiveCreditOrganizationMember &&
        QUICK_SESSION_VISIBILITIES.includes(this.session?.visibility)
      )
    },
    // One of the user's organizations, or the impersonated one (its module
    // is registered by the router)
    isLiveCreditOrganizationMember() {
      return (
        this.$store.getters["organizations/isInOrganization"](
          this.organizationId,
        ) || this.org.isRegistered()
      )
    },
    // live block of the org usage summary, null when not watched.
    liveCredit() {
      if (!this.isLiveCreditWatched) return null
      return this.org.get("billing/live", null)
    },
  },
  created() {
    // Plain instance field: a timer handle has no business being reactive.
    this.liveCreditTimer = null
  },
  mounted() {
    this.startLiveCreditPolling()
  },
  beforeDestroy() {
    this.stopLiveCreditPolling()
  },
  methods: {
    startLiveCreditPolling() {
      if (!this.isLiveCreditWatched) return
      this.refreshLiveCredit()
      this.liveCreditTimer = setInterval(
        this.refreshLiveCredit,
        POLL_INTERVAL_MS,
      )
    },
    stopLiveCreditPolling() {
      clearInterval(this.liveCreditTimer)
      this.liveCreditTimer = null
    },
    // The session may run in an organization none of whose pages was visited
    async refreshLiveCredit() {
      try {
        const organizationStore = await ensureOrganizationStore(
          this.$store,
          this.organizationId,
        )
        await organizationStore.dispatch("billing/fetchUsage")
      } catch (error) {
        console.error("Live credit refresh failed", error)
      }
    },
  },
}
