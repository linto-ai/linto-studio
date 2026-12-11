// The distinct organizations of a list of medias, in order of appearance. A
// media that does not say its organization is skipped.
export function computeMediaOrganizationIds(medias) {
  const organizationIds = medias
    .map((media) => media?.organization?.organizationId)
    .filter(Boolean)
  return [...new Set(organizationIds)]
}
