// Global billing: the plan catalog and the upgrade wizard. What belongs to
// one organization (usage, lots, subscriptions, packs) lives in its module,
// org/<organizationId>/billing (store/org/billing/createBillingModule.js).
export default function state() {
  return {
    plans: [],
    // Upgrade/onboarding wizard visibility, settable from anywhere (footer
    // button, quota-gated API calls, locked-feature CTAs) without a direct
    // reference to the component that renders it (see OnboardingWizard.vue).
    upgradeModalOpen: false,
    upgradeReason: null, // { code, reason, capability, remaining } | null
    // Organization the wizard was opened for, null for the page's one
    upgradeOrganizationId: null,
    // Plan the wizard opens on instead of the plan list (e.g. "business" from
    // the "create an organization" button) | null
    upgradePlanKey: null,
    // The wizard opens on the reactivation of the plan a team org lost
    reactivationRequested: false,
  }
}
