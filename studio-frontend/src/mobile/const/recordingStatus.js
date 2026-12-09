// Life of a local recording: recording → local (on the phone only, until
// the user sends it) → queued (sent as soon as the network allows) →
// uploading → uploaded (audio kept on the phone) or error.
export const RECORDING_STATUS = Object.freeze({
  RECORDING: "recording",
  LOCAL: "local",
  QUEUED: "queued",
  UPLOADING: "uploading",
  UPLOADED: "uploaded",
  ERROR: "error",
})

// The recordings the user can send to an organization: one still only on
// the phone, or one already sent whose audio was kept (sent as a copy).
export const SENDABLE_RECORDING_STATUSES = Object.freeze([
  RECORDING_STATUS.LOCAL,
  RECORDING_STATUS.UPLOADED,
])
