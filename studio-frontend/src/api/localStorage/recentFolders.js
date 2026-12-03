const STORAGE_PREFIX = "folders.recent."

// Recently used destination folders, per organization and user, newest first.
// Kept in localStorage for now: the functions are async and shaped like a
// studio-api call so the store can switch to a server endpoint without any
// other change. Storage failures are silent: the list simply starts empty.

function storageKey(organizationId, userId) {
  return `${STORAGE_PREFIX}${organizationId}.${userId}`
}

/**
 * @param {string} organizationId
 * @param {string} userId
 * @returns {Promise<string[]>} folder ids, newest first
 */
export async function apiFetchRecentFolderIds(organizationId, userId) {
  try {
    const raw = localStorage.getItem(storageKey(organizationId, userId))
    const folderIds = raw ? JSON.parse(raw) : []
    return Array.isArray(folderIds) ? folderIds : []
  } catch (error) {
    console.error("cannot read recent folders", error)
    return []
  }
}

/**
 * @param {string} organizationId
 * @param {string} userId
 * @param {string[]} folderIds - newest first
 * @returns {Promise<void>}
 */
export async function apiSaveRecentFolderIds(
  organizationId,
  userId,
  folderIds,
) {
  try {
    localStorage.setItem(
      storageKey(organizationId, userId),
      JSON.stringify(folderIds),
    )
  } catch (error) {
    console.error("cannot persist recent folders", error)
  }
}
