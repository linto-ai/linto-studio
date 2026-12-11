import { computeTranscriptionCredit } from "@/mobile/tools/computeTranscriptionCredit.js"
import { apiGetCredits, apiGetUsage } from "@/api/studio-api/cloud.js"

const STORAGE_PREFIX = "mobile.transcriptionCredit."

/**
 * An organization's transcription minutes, for the send screens and the
 * recordings waiting for minutes: any organization, not only the current
 * one. Read apart from the organizations' store modules: the pickers list
 * every organization, and registering a module for each would load its
 * detail too, for a mere figure kept on the phone.
 * Read from the server and remembered on the phone; when the server cannot be read
 * (offline), the remembered value comes back with `cached: true` and the
 * time it was read. Null outside the cloud, when nothing is counted, or
 * when nothing was ever read. Never throws.
 * @param {object} store
 * @param {string} organizationId
 * @returns {Promise<{ minutes: number, resetAt: string|null, syncedAt: number, cached: boolean }|null>}
 */
export async function loadTranscriptionCredit(store, organizationId) {
  if (!store.getters["apiStatus/isSaas"] || !organizationId) return null
  const [usage, lots] = await readBilling(organizationId)
  if (!usage || !lots) {
    const remembered = readRememberedCredit(organizationId)
    return remembered ? { ...remembered, cached: true } : null
  }
  const credit = computeTranscriptionCredit({ usage, lots })
  const read = credit ? { ...credit, syncedAt: Date.now() } : null
  rememberCredit(organizationId, read)
  return read ? { ...read, cached: false } : null
}

// [usage, credit lots], each null when it cannot be read.
async function readBilling(organizationId) {
  try {
    const [usage, credits] = await Promise.all([
      apiGetUsage(organizationId),
      apiGetCredits(organizationId),
    ])
    return [usage ?? null, credits?.lots ?? null]
  } catch (error) {
    console.error("cannot read the transcription minutes", error)
    return [null, null]
  }
}

function readRememberedCredit(organizationId) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + organizationId)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function rememberCredit(organizationId, credit) {
  try {
    if (credit) {
      localStorage.setItem(
        STORAGE_PREFIX + organizationId,
        JSON.stringify(credit),
      )
    } else {
      localStorage.removeItem(STORAGE_PREFIX + organizationId)
    }
  } catch (error) {
    console.error("cannot remember the transcription credit", error)
  }
}
