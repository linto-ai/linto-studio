import { getImpersonatedOrgId } from "@/tools/backoffice/getImpersonatedOrgId.js"

const state = {
  organizations: {}, // key: organizationId, value: organization
  // organization viewed read-only by an admin, null when not impersonating
  impersonatedOrganizationId: getImpersonatedOrgId(),
  // The organization the user works in (the switcher's), null until seeded.
  // One writer per app: the desktop router, the mobileWorkspace store.
  activeOrganizationId: null,
  // Media list shown, set by the router: one of ORGANIZATION_MEDIA_LISTS
  // ("done" is the inbox and the folders) or USER_MEDIA_LISTS
  currentMediaList: "done",
}

export default state
