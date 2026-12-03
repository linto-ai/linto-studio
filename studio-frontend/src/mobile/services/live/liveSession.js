import {
  apiGetTranscriberProfilesByOrganization,
  apiCreateQuickSession,
} from "@/api/studio-api/session.js"
import { DEFAULT_SECURITY_LEVEL } from "@/const/securityLevels"

// Live sessions from the phone: profiles that allow a quick meeting and the
// start. The running session and its stop go through the quickSession store,
// shared with the desktop. None throws.

export async function loadLiveProfiles(organizationId) {
  try {
    const profiles =
      await apiGetTranscriberProfilesByOrganization(organizationId)
    return profiles.filter((profile) => profile.quickMeeting)
  } catch (error) {
    console.error("cannot load live profiles", error)
    return []
  }
}

export async function startLiveSession(organizationId, channel) {
  try {
    const result = await apiCreateQuickSession(organizationId, {
      channels: [channel],
      meta: { securityLevel: DEFAULT_SECURITY_LEVEL },
    })
    return { ok: result?.status === "success" }
  } catch (error) {
    console.error("cannot start live session", error)
    return { ok: false }
  }
}
