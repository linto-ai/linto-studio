/**
 * The organization a recording is offered to by default: the one open on
 * the home screen when the user can send there, else the first they can.
 * @param {{ id: string }[]} organizations - listSendOrganizations
 * @param {string|null} currentId - the organization open on the home screen
 * @returns {string|null} null when the user can send nowhere
 */
export function pickDefaultSendOrganization(organizations, currentId) {
  const sendable = organizations.some(({ id }) => id === currentId)
  return sendable ? currentId : (organizations[0]?.id ?? null)
}
