import {
  apiGetUsage,
  apiGetUsageByMember,
  apiGetSubscriptions,
  apiChangeSubscription,
  apiCreateCreditsCheckout,
  apiGetPacks,
  apiGetCredits,
} from "@/api/studio-api/cloud"
import { isQuotaUnlimited } from "@/tools/billing/billingMeters"
import { isLiveCreditExhausted } from "@/tools/billing/isLiveCreditExhausted"
import { computePurchasablePacks } from "@/tools/billing/pack/computePurchasablePacks"
import { computePackUsage } from "@/tools/billing/pack/computePackUsage"
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  BILLING_METER_LABELS,
} from "@/const/billing"

// Billing of one organization, at ["org", organizationId, "billing"]: its
// usage summary, prepaid lots, subscriptions and pack catalog. The plan
// catalog and the upgrade wizard stay in the global `billing` module.
export function createBillingModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      // GET /cloud/packs, null until loaded. Kept per organization: what it
      // may buy depends on its plan
      packs: null,
      // Active subscription (org admin only)
      subscription: null,
      // Every subscription row, ended ones included (org admin only)
      subscriptions: [],
      // { planKey, mode, seats, locked, capabilities: {...}, live: {...} }
      usage: null,
      // `lots` of GET /cloud/credits/:orgId, null until loaded
      creditLots: null,
      // { planKey, seats, members: { userId: {cap:{used,events}} } }
      usageByMember: null,
      loading: false,
    }),
    getters: {
      packs: (s) => s.packs || [],
      // Packs the organization's plan may buy, catalog order kept
      purchasablePacks: (s, g) =>
        computePurchasablePacks(g.packs, g.currentPlan),
      usage: (s) => s.usage,
      creditLots: (s) => s.creditLots,
      usageByMember: (s) => s.usageByMember,
      subscription: (s) => s.subscription,
      subscriptions: (s) => s.subscriptions,
      loading: (s) => s.loading,
      planKey: (s) =>
        s.usage?.planKey || s.subscription?.planKey || "free_payg",
      // normal | comp | managed
      mode: (s) => s.usage?.mode || s.subscription?.mode || "normal",
      // comp and managed orgs have no gate and no limit.
      isUnmetered: (s, g) => g.mode !== "normal",
      // Team org without a team plan: every gated call is refused server-side.
      locked: (s) => s.usage?.locked === true,
      isFree: (s, g) => g.planKey === "free_payg",
      currentPlan: (s, g, rootState, rootGetters) =>
        rootGetters["billing/plans"].find((p) => p.planKey === g.planKey) ||
        null,
      isPaid: (s, g) => !g.isFree,
      planLabel: (s, g) => g.currentPlan?.displayName || "",
      // Per-seat plan: seats are bought and cap the collaborators
      isPerSeat: (s, g) => g.currentPlan?.pricing?.perSeat === true,
      // Seat capacity of the subscription (per-seat plans), caps the collaborators
      seats: (s) => s.usage?.seats || s.subscription?.seats || 1,
      // Live balance block of the usage summary (null until loaded).
      live: (s) => s.usage?.live || null,
      // No live minutes left: live transcription would be refused.
      isLiveCreditExhausted: (s, g) =>
        !g.isUnmetered && isLiveCreditExhausted(g.live),

      // Is a capability available on the plan? Drives UI locks. The usage
      // summary is authoritative (it already applies the org mode); the
      // catalog is the fallback while it loads. Quota and credit capabilities
      // are "available", their limit is enforced server-side.
      can: (s, g) => (capability) => {
        if (g.mode === "managed") return true
        if (g.locked) return false
        const c = s.usage?.capabilities?.[capability]
        if (c) {
          if (c.type === "boolean") return c.enabled === true
          return true
        }
        const rule = g.currentPlan?.entitlements?.[capability]
        if (!rule) return false
        if (rule.type === "boolean") return rule.value === true
        return true
      },

      // Quota gauges, display-ready.
      meters: (s) => {
        const caps = s.usage?.capabilities
        if (!caps) return []
        return Object.entries(caps)
          .filter(([, c]) => c && c.type === "quota")
          .map(([key, c]) => {
            const unlimited = isQuotaUnlimited(c.limit, c.unit)
            const percent = unlimited
              ? 0
              : Math.min(100, Math.round((c.used / Math.max(1, c.limit)) * 100))
            return {
              key,
              used: c.used,
              limit: c.limit,
              remaining: c.remaining,
              resetAt: c.resetAt,
              unit: c.unit, // minutes | credits | count
              period: c.period,
              unlimited,
              percent,
              label: BILLING_METER_LABELS[key] || key,
            }
          })
      },

      // Headline meter for the sidebar footer bar.
      primaryMeter: (s, g) =>
        g.meters.find((m) => m.key === "import.minutes") || g.meters[0] || null,

      // What was used of the transcription packs, null when the plan does
      // not top its file quota up with them (a file pack bought on Free sits
      // unused on Premium) or there is no pack
      transcriptionPackUsage: (s) => {
        const quota = s.usage?.capabilities?.["import.minutes"]
        if (!quota?.topUp) return null
        return computePackUsage(s.creditLots, "transcription")
      },

      // True when any quota is exhausted (drives the upsell emphasis).
      needsUpgrade: (s, g) =>
        g.meters.some(
          (m) => !m.unlimited && m.remaining != null && m.remaining <= 0,
        ),
    },
    mutations: {
      setPacks(state, packs) {
        state.packs = packs || null
      },
      setSubscription(state, subscription) {
        state.subscription = subscription || null
      },
      setSubscriptions(state, subscriptions) {
        state.subscriptions = Array.isArray(subscriptions) ? subscriptions : []
      },
      setUsage(state, usage) {
        state.usage = usage || null
      },
      setCreditLots(state, lots) {
        state.creditLots = Array.isArray(lots) ? lots : null
      },
      setUsageByMember(state, data) {
        state.usageByMember = data || null
      },
      setLoading(state, value) {
        state.loading = !!value
      },
    },
    actions: {
      // Null when the catalog can't be read.
      async fetchPacks({ commit }) {
        const packs = await apiGetPacks()
        if (packs) commit("setPacks", packs)
        return packs || null
      },

      // What a pack purchase needs: the packs and the plans that may buy
      // them. Reloaded every time: the catalog differs from one organization
      // to another.
      async loadPackCatalog({ dispatch }) {
        await Promise.all([
          dispatch("fetchPacks"),
          dispatch("billing/fetchPlans", null, { root: true }),
        ])
      },

      // Creates the Stripe Checkout of a pack. Returns the page to send the
      // browser to, which comes back to returnUrl with
      // ?type=credits&status=success|cancel; null when Stripe can't be reached.
      async startPackCheckout(context, { packKey, returnUrl }) {
        const session = await apiCreateCreditsCheckout(organizationId, {
          packKey,
          returnUrl,
        })
        return session?.url || null
      },

      async fetchUsage({ commit }) {
        const usage = await apiGetUsage(organizationId)
        if (usage) commit("setUsage", usage)
        return usage
      },

      // The prepaid lots of every kind; null when they can't be read.
      async fetchCreditLots({ commit }) {
        const credits = await apiGetCredits(organizationId)
        if (credits) commit("setCreditLots", credits.lots)
        return credits?.lots || null
      },

      async fetchUsageByMember({ commit }) {
        const data = await apiGetUsageByMember(organizationId)
        if (data) commit("setUsageByMember", data)
        return data
      },

      // Org admin only (the route is admin-guarded): dispatched by the
      // subscription panel, never by the shared footer.
      async fetchSubscriptions({ commit }) {
        const subs = await apiGetSubscriptions(organizationId)
        const active = Array.isArray(subs)
          ? subs.find((x) => ACTIVE_SUBSCRIPTION_STATUSES.includes(x.status))
          : null
        commit("setSubscription", active || null)
        commit("setSubscriptions", subs)
        return subs
      },

      // Seat capacity of a per-seat plan, bought and released in place.
      // `seats` is the TOTAL, never a delta, and the API floors it at the
      // org's current collaborators and at the plan's included seats — so the
      // caller reads the seat count back from the refreshed usage, never from
      // what it asked for. Stripe invoices the prorated difference right away
      // (proration_behavior "always_invoice"). Org admin only; null when the
      // change is refused.
      async changeSeats({ dispatch }, { seats } = {}) {
        if (typeof seats !== "number") return null
        const subscription = await apiChangeSubscription(organizationId, {
          seats,
        })
        if (!subscription) return null
        await dispatch("refresh")
        await dispatch("fetchSubscriptions")
        return subscription
      },

      // What every member may load: the plan catalog, the org's usage
      // summary and its prepaid lots.
      async refresh({ commit, dispatch }) {
        commit("setLoading", true)
        try {
          await Promise.all([
            dispatch("billing/fetchPlans", null, { root: true }),
            dispatch("fetchUsage"),
            dispatch("fetchCreditLots"),
          ])
        } finally {
          commit("setLoading", false)
        }
      },
    },
  }
}
