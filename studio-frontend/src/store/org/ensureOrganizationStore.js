import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

/**
 * The store accessor of one of the user's organizations, its module
 * registered first when no page of it was visited yet (a live or a checkout
 * of another organization than the one shown). An organization already
 * registered is not ensured again: that would reload its detail each time.
 * @param {object} store
 * @param {string} organizationId
 * @returns {Promise<object>} the accessor (createOrganizationStoreAccessor)
 */
export async function ensureOrganizationStore(store, organizationId) {
  const organizationStore = createOrganizationStoreAccessor(
    store,
    organizationId,
  )
  if (!organizationStore.isRegistered()) {
    await store.dispatch("organizations/ensureOrganization", organizationId)
  }
  return organizationStore
}
