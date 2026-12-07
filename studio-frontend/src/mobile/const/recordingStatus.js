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
