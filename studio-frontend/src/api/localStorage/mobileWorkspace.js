const STORAGE_PREFIX = "mobile.workspace."

// Active workspace of the mobile app (the organization it shows), kept on
// the phone. One key per instance (the native app can switch instances,
// all sharing one localStorage), holding { [userId]: organizationId }.
// Storage failures are silent: the default organization simply applies.

/**
 * @param {string} instance - the instance's API root (API_ENDPOINTS.root)
 * @param {string} userId
 * @returns {string|null}
 */
export function readWorkspaceOrganizationId(instance, userId) {
  return readInstanceWorkspaces(instance)[userId] ?? null
}

/**
 * @param {string} instance
 * @param {string} userId
 * @param {string} organizationId
 */
export function saveWorkspaceOrganizationId(instance, userId, organizationId) {
  writeInstanceWorkspaces(instance, {
    ...readInstanceWorkspaces(instance),
    [userId]: organizationId,
  })
}

/**
 * @param {string} instance
 * @param {string} userId
 */
export function forgetWorkspaceOrganizationId(instance, userId) {
  const workspaces = readInstanceWorkspaces(instance)
  delete workspaces[userId]
  writeInstanceWorkspaces(instance, workspaces)
}

/**
 * Every user's workspace on that instance.
 * @param {string} instance
 */
export function forgetInstanceWorkspaces(instance) {
  try {
    localStorage.removeItem(STORAGE_PREFIX + instance)
  } catch (error) {
    console.error("cannot forget the workspaces", error)
  }
}

function readInstanceWorkspaces(instance) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + instance))
    return saved && typeof saved === "object" ? saved : {}
  } catch {
    return {}
  }
}

function writeInstanceWorkspaces(instance, workspaces) {
  try {
    localStorage.setItem(STORAGE_PREFIX + instance, JSON.stringify(workspaces))
  } catch (error) {
    console.error("cannot persist the workspace", error)
  }
}
