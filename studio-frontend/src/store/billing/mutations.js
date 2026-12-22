export default {
  setPlans(state, plans) {
    state.plans = plans || []
  },
  openUpgradeModal(state, { organizationId, reason }) {
    state.upgradeModalOpen = true
    state.upgradeOrganizationId = organizationId
    state.upgradeReason = reason || null
  },
  openUpgradeModalOnPlan(state, { organizationId, planKey }) {
    state.upgradeModalOpen = true
    state.upgradeOrganizationId = organizationId
    state.upgradePlanKey = planKey
  },
  openReactivationModal(state, organizationId) {
    state.upgradeModalOpen = true
    state.upgradeOrganizationId = organizationId
    state.reactivationRequested = true
  },
  closeUpgradeModal(state) {
    state.upgradeModalOpen = false
    state.upgradeOrganizationId = null
    state.upgradeReason = null
    state.upgradePlanKey = null
    state.reactivationRequested = false
  },
}
