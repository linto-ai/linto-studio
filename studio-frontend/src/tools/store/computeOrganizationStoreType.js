import { ORGANIZATION_STORE_ROOT } from "../../const/organizationStore.js"

// Namespaced type of a getter, action or mutation of an organization's module.
export function computeOrganizationStoreType(organizationId, name) {
  return `${ORGANIZATION_STORE_ROOT}/${organizationId}/${name}`
}
