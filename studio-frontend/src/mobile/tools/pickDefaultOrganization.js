/**
 * The organization the mobile app opens on (its active workspace): the one
 * remembered on the phone when the user is still a member of it, otherwise
 * the favorite one, otherwise the user's own personal space, otherwise the
 * first one.
 * @param {{ _id: string, personal?: boolean, owner?: string }[]} organizations - the user's organizations
 * @param {{ userId: string, rememberedId: string|null, favoriteId: string|null }} choices
 * @returns {string|null}
 */
export function pickDefaultOrganization(
  organizations,
  { userId, rememberedId, favoriteId },
) {
  const remembered = organizations.find((org) => org._id === rememberedId)
  if (remembered) return remembered._id
  const favorite = organizations.find((org) => org._id === favoriteId)
  if (favorite) return favorite._id
  const personal = organizations.find(
    (org) => org.personal && org.owner === userId,
  )
  if (personal) return personal._id
  return organizations[0]?._id ?? null
}
