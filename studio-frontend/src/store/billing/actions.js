import { apiGetPlans } from "@/api/studio-api/cloud"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { computeOrganizationStoreType } from "@/tools/store/computeOrganizationStoreType.js"

export default {
  async fetchPlans({ commit }) {
    const plans = await apiGetPlans()
    if (plans) commit("setPlans", plans)
    return plans
  },

  // Opens the onboarding/upgrade wizard (OnboardingWizard.vue) for
  // `organizationId`; when omitted, the wizard shows the page's organization.
  // `reason` is the optional { code, reason, capability, remaining } gating
  // detail from a 402/403 SaaS response, shown as a contextual hint.
  // A refusal in a locked team org comes from the lost plan: the plan list
  // can't lift it (Premium is refused to a team org, Business would create a
  // new one), so its admin goes to the reactivation instead. Opened without a
  // reason (return from Stripe, footer), the wizard stays where it is told.
  async openUpgradeModal(
    { commit, dispatch, rootState, rootGetters },
    { organizationId, reason = null } = {},
  ) {
    const targetId = organizationId ?? null
    if (reason && targetId && rootState.org?.[targetId]) {
      // Its plan may never have been read (an organization other than the
      // current one)
      if (
        !rootGetters[computeOrganizationStoreType(targetId, "billing/usage")]
      ) {
        await dispatch(
          computeOrganizationStoreType(targetId, "billing/fetchUsage"),
          null,
          { root: true },
        )
      }
      const isLocked =
        rootGetters[computeOrganizationStoreType(targetId, "billing/locked")]
      const isAdmin =
        rootGetters["organizations/getRoleInOrganization"](targetId) ===
        ORGANIZATION_ROLES.ADMINISTRATOR
      if (
        isLocked &&
        isAdmin &&
        (await dispatch("openReactivationModal", { organizationId: targetId }))
      ) {
        return
      }
    }
    commit("openUpgradeModal", { organizationId: targetId, reason })
  },
  // Opens the wizard straight on one plan's own step. The catalog is loaded
  // first: the wizard renders nothing for a plan it doesn't know yet.
  // Opened for no organization: the plan (Business) creates a new one.
  async openUpgradeModalOnPlan({ commit, dispatch, state }, planKey) {
    if (!state.plans.length) await dispatch("fetchPlans")
    commit("openUpgradeModalOnPlan", { organizationId: null, planKey })
  },
  // Opens the wizard on the reactivation of Business, the plan a locked team
  // org lost (`organizationId`, required). Its ended subscription seeds the
  // seats and the period, all its members (API keys included, the API bills
  // them a seat too) the floor.
  // False when the catalog can't be read: the wizard would have nothing to show.
  async openReactivationModal(
    { commit, dispatch, state, rootState },
    { organizationId } = {},
  ) {
    if (!organizationId) {
      console.error("Reactivation opened without an organization")
      return false
    }
    const targetId = organizationId
    // Read by OnboardingWizard through the organization's module
    const isRegistered = Boolean(rootState.org?.[targetId])
    await Promise.all([
      state.plans.length ? null : dispatch("fetchPlans"),
      isRegistered
        ? dispatch(
            computeOrganizationStoreType(
              targetId,
              "billing/fetchSubscriptions",
            ),
            null,
            { root: true },
          )
        : null,
      isRegistered
        ? dispatch(
            computeOrganizationStoreType(targetId, "members/reloadAllUsers"),
            null,
            { root: true },
          )
        : null,
    ])
    if (!state.plans.some((plan) => plan.planKey === "business")) return false
    commit("openReactivationModal", targetId)
    return true
  },
  closeUpgradeModal({ commit }) {
    commit("closeUpgradeModal")
  },
}
