// Global billing getters. The getters of one organization's plan and usage
// (can, locked, planKey, live…) are in org/<organizationId>/billing.
export default {
  plans: (s) => s.plans,
  upgradeModalOpen: (s) => s.upgradeModalOpen,
  upgradeReason: (s) => s.upgradeReason,
  // Organization the wizard was opened for, null when opened without one
  // (OnboardingWizard then shows the page's organization)
  upgradeOrganizationId: (s) => s.upgradeOrganizationId,
  upgradePlanKey: (s) => s.upgradePlanKey,
  reactivationRequested: (s) => s.reactivationRequested,
  // Paid plans the catalog offers, cheapest first. Drives the upgrade choice.
  paidPlans: (s) =>
    s.plans
      .filter((p) => p.pricing && p.pricing.model !== "free")
      .sort(
        (a, b) => (a.pricing.amountCents || 0) - (b.pricing.amountCents || 0),
      ),
  // Cheapest catalog plan that grants `capability` — drives the "included in
  // the X plan" hint on a locked feature. null while the catalog isn't
  // loaded yet, or if no plan grants it.
  planFor: (s) => (capability) => {
    const grants = (plan) => {
      const rule = plan.entitlements?.[capability]
      if (!rule) return false
      return rule.type === "boolean" ? rule.value === true : true
    }
    return (
      [...s.plans]
        .sort(
          (a, b) =>
            (a.pricing?.amountCents || 0) - (b.pricing?.amountCents || 0),
        )
        .find(grants) || null
    )
  },
}
