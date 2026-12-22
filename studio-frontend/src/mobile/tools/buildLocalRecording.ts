import { RECORDING_STATUS } from "../const/recordingStatus.js"
import type { AudioStorage, LocalRecording } from "../types/localRecording.ts"

/**
 * The row of a recording whose microphone just started: nothing recorded
 * yet, nothing decided about its sending (organization, transcription),
 * which the user chooses only when sending it.
 */
export function buildLocalRecording({
  id,
  name,
  keepAudio,
  locale,
  mimeType,
  storage,
  createdAt,
}: {
  id: string
  name: string
  keepAudio: boolean
  locale: string
  mimeType: string
  storage: AudioStorage
  createdAt: number
}): LocalRecording {
  return {
    id,
    createdAt,
    locale,
    name,
    keepAudio,
    status: RECORDING_STATUS.RECORDING,
    audio: {
      storage,
      mimeType,
      durationMs: 0,
      sizeBytes: 0,
      peakLevel: null,
      gaps: [],
      interruptedAt: null,
    },
    conversation: {
      organizationId: null,
      transcription: null,
      sharing: null,
      id: null,
      sentAt: null,
      sendProgress: 0,
      sendError: null,
    },
  }
}
