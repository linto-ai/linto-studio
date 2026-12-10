import { ORGANIZATION_ROLES } from "../../const/organizationRoles.js"
import { getUserRoleInOrganization } from "./getUserRoleInOrganization.js"

// Same rule as the server: the owner of the media, or a maintainer of its
// organization (the one given, which the user may not belong to).
export function canTransferConversation(conversation, userId, organization) {
  if (!conversation || !userId) return false
  if (conversation.owner === userId) return true
  if (organization?._id !== conversation.organization?.organizationId) {
    return false
  }
  const role = getUserRoleInOrganization(organization, userId)
  return role >= ORGANIZATION_ROLES.MAINTAINER
}
