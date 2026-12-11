import { ORGANIZATION_STORE_ROOT } from "../../const/organizationStore.js"

// Path given to store.registerModule for an organization's module.
export function computeOrganizationModulePath(organizationId) {
  return [ORGANIZATION_STORE_ROOT, organizationId]
}
