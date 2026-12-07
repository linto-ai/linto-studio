import { RECORDING_STATUS } from "../const/recordingStatus.js"
import type {
  ConversationSettings,
  LocalRecording,
} from "../types/localRecording.ts"

/**
 * The row of a copy of a recording, queued to be sent to an organization
 * with its own settings: the same audio (its storage is filled in once
 * the audio is copied) and recording date, nothing of the source's
 * sending.
 */
export function buildRecordingCopy(
  source: LocalRecording,
  {
    id,
    name,
    keepAudio,
    organizationId,
    settings,
  }: {
    id: string
    name: string
    keepAudio: boolean
    organizationId: string
    settings: ConversationSettings
  },
): LocalRecording {
  return {
    ...source,
    id,
    name,
    keepAudio,
    status: RECORDING_STATUS.QUEUED,
    audio: { ...source.audio, gaps: [...source.audio.gaps] },
    conversation: {
      organizationId,
      transcription: settings.transcription,
      sharing: settings.sharing,
      id: null,
      sentAt: null,
      sendProgress: 0,
      sendError: null,
    },
  }
}
