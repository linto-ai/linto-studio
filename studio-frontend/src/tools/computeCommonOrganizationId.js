// Returns the organization id shared by every conversation, or null when the
// list is empty or the conversations belong to different organizations.
export function computeCommonOrganizationId(conversations) {
  if (conversations.length === 0) return null
  const organizationId = conversations[0].organization?.organizationId ?? null
  if (
    conversations.every(
      (c) => c.organization?.organizationId === organizationId,
    )
  ) {
    return organizationId
  }
  return null
}
