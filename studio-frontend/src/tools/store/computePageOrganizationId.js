// The organization a page shows: its route's, or the default one on pages
// without organization (user settings) and in the backoffice, whose route
// organizationId is an inspected organization, not the user's.
export function computePageOrganizationId(route, defaultOrganizationId) {
  if (route?.meta?.backoffice) return defaultOrganizationId
  return route?.params?.organizationId ?? defaultOrganizationId
}
