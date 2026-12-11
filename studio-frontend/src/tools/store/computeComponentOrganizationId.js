import { computePageOrganizationId } from "./computePageOrganizationId.js"

// The organization a role or permission mixin reads for its host component:
// the host's own (an organizationId prop or computed, organizationStoreMixin
// included), else the route's, else the default one (org-less pages and
// components outside the router view).
export function computeComponentOrganizationId(component) {
  return (
    component.organizationId ??
    computePageOrganizationId(
      component.$route,
      component.$store.getters["organizations/getDefaultOrganizationId"],
    )
  )
}
