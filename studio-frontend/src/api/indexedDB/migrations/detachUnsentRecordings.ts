import { RECORDING_STATUS } from "../../../mobile/const/recordingStatus.js"
import type {
  LocalRecording,
  RecordingStatus,
  ServerConversation,
} from "../../../mobile/types/localRecording.ts"

// A row of database version 3: the organization on the row, chosen when
// the recording started, and the "naming" status of the stop sheet.
export type LocatedRecording = Omit<
  LocalRecording,
  "status" | "conversation"
> & {
  organizationId: string
  status: RecordingStatus | "naming"
  conversation: Omit<ServerConversation, "organizationId">
}

const UNSENT_STATUSES = ["naming", RECORDING_STATUS.RECORDING]

/**
 * Database version 4: the organization belongs to the sending, chosen by
 * the user when sending. A recording the user had not sent yet (on its
 * stop sheet, or cut short while recording) stays on the phone with
 * nothing decided: no organization, no settings. The others keep the
 * organization they were sent, or queued, to.
 */
export function detachUnsentRecordings({
  organizationId,
  status,
  conversation,
  ...row
}: LocatedRecording): LocalRecording {
  switch (true) {
    case UNSENT_STATUSES.includes(status):
      return {
        ...row,
        status:
          status === RECORDING_STATUS.RECORDING
            ? RECORDING_STATUS.RECORDING
            : RECORDING_STATUS.LOCAL,
        conversation: {
          ...conversation,
          organizationId: null,
          transcription: null,
          sharing: null,
        },
      }
    default:
      return {
        ...row,
        status: status as RecordingStatus,
        conversation: { ...conversation, organizationId },
      }
  }
}
