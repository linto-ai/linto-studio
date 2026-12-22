import test from "ava"
import { detachUnsentRecordings } from "../detachUnsentRecordings.ts"

const transcription = {
  serviceName: "whisper",
  endpoint: "stt/transcribe",
  lang: "fr-FR",
  transcriptionConfig: {},
  speakerIdentificationCollections: ["voices-1"],
}

function locatedRow(status) {
  return {
    id: "rec-1",
    organizationId: "org-1",
    createdAt: 10,
    locale: "fr-FR",
    name: "Meeting",
    keepAudio: true,
    status,
    audio: {
      storage: { kind: "chunks" },
      mimeType: "audio/webm",
      durationMs: 60_000,
      sizeBytes: 1200,
      peakLevel: 0.5,
      gaps: [],
      interruptedAt: null,
    },
    conversation: {
      transcription,
      sharing: { membersRight: 1, folderId: "folder-1" },
      id: null,
      sentAt: null,
      sendProgress: 0,
      sendError: null,
    },
  }
}

test("detachUnsentRecordings() keeps the organization of what was already sent or queued", (t) => {
  for (const status of ["queued", "uploading", "uploaded", "error"]) {
    const row = detachUnsentRecordings(locatedRow(status))
    t.is(row.status, status)
    t.false("organizationId" in row)
    t.is(row.conversation.organizationId, "org-1")
    t.is(row.conversation.transcription, transcription)
    t.deepEqual(row.conversation.sharing, {
      membersRight: 1,
      folderId: "folder-1",
    })
  }
})

test("detachUnsentRecordings() leaves a stop sheet's recording on the phone, nothing decided", (t) => {
  const row = detachUnsentRecordings(locatedRow("naming"))
  t.is(row.status, "local")
  t.false("organizationId" in row)
  t.deepEqual(row.conversation, {
    organizationId: null,
    transcription: null,
    sharing: null,
    id: null,
    sentAt: null,
    sendProgress: 0,
    sendError: null,
  })
  t.is(row.audio.sizeBytes, 1200)
  t.is(row.name, "Meeting")
})

test("detachUnsentRecordings() leaves a recording cut short to the load, nothing decided", (t) => {
  const row = detachUnsentRecordings(locatedRow("recording"))
  t.is(row.status, "recording")
  t.is(row.conversation.organizationId, null)
  t.is(row.conversation.transcription, null)
  t.is(row.conversation.sharing, null)
})
