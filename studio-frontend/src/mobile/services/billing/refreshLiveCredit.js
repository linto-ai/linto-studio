import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"

/**
 * Reloads the organization usage summary, which carries its live balance,
 * into the organization's store module (registered first when the live runs
 * in another organization than the workspace's). Only the cloud instance
 * counts live minutes: elsewhere, nothing to load.
 * @param {object} store
 * @param {string} organizationId
 * @returns {Promise<object|null>} the usage summary, null outside the cloud
 */
export async function refreshLiveCredit(store, organizationId) {
  if (!store.getters["apiStatus/isSaas"]) return null
  const organizationStore = await ensureOrganizationStore(store, organizationId)
  return organizationStore.dispatch("billing/fetchUsage")
}
