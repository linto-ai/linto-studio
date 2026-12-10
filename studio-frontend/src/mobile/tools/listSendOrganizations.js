import { canUploadMedia } from "./canUploadMedia.js"

/**
 * The organizations a recording can be sent to, as the send screens show
 * them: only those where the user may upload, the personal space first,
 * then by name.
 * @param {object[]} organizations - organizations/getOrganizationsWithUserContext
 * @returns {{ id: string, name: string, personal: boolean, memberCount: number }[]}
 */
export function listSendOrganizations(organizations) {
  return organizations
    .filter((organization) =>
      canUploadMedia(organization.permissions, organization.role),
    )
    .map((organization) => ({
      id: organization._id,
      name: organization.displayName,
      personal: Boolean(organization.personal),
      memberCount: organization.users?.length ?? 0,
    }))
    .sort(comparePersonalFirstThenName)
}

function comparePersonalFirstThenName(a, b) {
  return Number(b.personal) - Number(a.personal) || a.name.localeCompare(b.name)
}
