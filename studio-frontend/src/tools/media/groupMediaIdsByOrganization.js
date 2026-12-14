// Splits media ids by the organization of each media, for the API routes
// scoped to one organization. A media missing from `medias`, or that does not
// say its organization, goes to defaultOrganizationId (null when unknown).
export function groupMediaIdsByOrganization(
  ids,
  medias,
  defaultOrganizationId,
) {
  const groups = new Map()
  for (const id of ids) {
    const media = medias.find((m) => m._id === id)
    const organizationId =
      media?.organization?.organizationId ?? defaultOrganizationId ?? null
    groups.set(organizationId, [...(groups.get(organizationId) ?? []), id])
  }
  return [...groups].map(([organizationId, groupIds]) => ({
    organizationId,
    ids: groupIds,
  }))
}
