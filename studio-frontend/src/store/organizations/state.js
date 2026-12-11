import { getImpersonatedOrgId } from "@/tools/backoffice/getImpersonatedOrgId.js"
import { getCookie } from "@/tools/auth/getCookie"

const state = {
  organizations: {}, // key: organizationId, value: organization
  // organization viewed read-only by an admin, null when not impersonating
  impersonatedOrganizationId: getImpersonatedOrgId(),
  // Last organization visited on desktop, kept in a cookie across sessions:
  // read once here, then committed with the cookie (a cookie is not reactive)
  lastVisitedOrganizationId: getCookie("organizationScope") ?? null,
  // Media list shown, set by the router: one of ORGANIZATION_MEDIA_LISTS
  // ("done" is the inbox and the folders) or USER_MEDIA_LISTS
  currentMediaList: "done",
}

export default state
