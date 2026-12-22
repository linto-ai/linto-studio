import { apiGetVoiceprintCollections } from "@/api/studio-api/voiceprintCollection.js"

// The voice collections of an organization, any of them (not only the
// one open on the home screen). Never throws: an unreachable API is an
// empty list.
export async function loadVoiceCollections(organizationId) {
  try {
    return (await apiGetVoiceprintCollections(organizationId)) ?? []
  } catch (error) {
    console.error("cannot load voice collections", error)
    return []
  }
}
