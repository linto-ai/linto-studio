const COLLECTION_TYPE = Object.freeze({
  CUSTOM: "custom",
  ORGANIZATION: "organization",
})

const VOICE_SAMPLE_TYPE = Object.freeze({
  LABEL: "label",
  USER: "user",
})

const STORAGE_MODE = Object.freeze({
  AUDIO: "audio",
  EMBEDDINGS: "embeddings",
})

const SYNC_STATE = Object.freeze({
  SYNCED: "synced",
  PENDING: "pending",
  ERROR: "error",
})

module.exports = {
  COLLECTION_TYPE,
  VOICE_SAMPLE_TYPE,
  STORAGE_MODE,
  SYNC_STATE,
}
