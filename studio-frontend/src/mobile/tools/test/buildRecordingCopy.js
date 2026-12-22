import test from "ava"
import { buildRecordingCopy } from "../buildRecordingCopy.ts"

const SETTINGS = {
  transcription: { serviceName: "fr-service" },
  sharing: { membersRight: 1, folderId: null },
}

function sentRecording() {
  return {
    id: "source",
    createdAt: 10,
    locale: "fr-FR",
    name: "Meeting",
    keepAudio: true,
    status: "uploaded",
    audio: {
      storage: { kind: "chunks" },
      mimeType: "audio/webm",
      durationMs: 60_000,
      sizeBytes: 1000,
      peakLevel: 0.5,
      gaps: [{ atMs: 1000, durationMs: 500, reason: "call" }],
      interruptedAt: null,
    },
    conversation: {
      organizationId: "first-org",
      transcription: { serviceName: "en-service" },
      sharing: { membersRight: 3, folderId: "folder" },
      id: "first-conversation",
      sentAt: 20,
      sendProgress: 100,
      sendError: null,
    },
  }
}

function copyOf(source) {
  return buildRecordingCopy(source, {
    id: "copy",
    name: "Copie de Meeting",
    keepAudio: false,
    organizationId: "second-org",
    settings: SETTINGS,
  })
}

test("buildRecordingCopy() queues a new row with the chosen name and settings", (t) => {
  const copy = copyOf(sentRecording())
  t.is(copy.id, "copy")
  t.is(copy.name, "Copie de Meeting")
  t.false(copy.keepAudio)
  t.is(copy.status, "queued")
  t.deepEqual(copy.conversation, {
    organizationId: "second-org",
    transcription: SETTINGS.transcription,
    sharing: SETTINGS.sharing,
    id: null,
    sentAt: null,
    sendProgress: 0,
    sendError: null,
  })
})

test("buildRecordingCopy() keeps the audio and the recording date of the source", (t) => {
  const source = sentRecording()
  const copy = copyOf(source)
  t.is(copy.createdAt, 10)
  t.is(copy.locale, "fr-FR")
  t.deepEqual(copy.audio, source.audio)
})

test("buildRecordingCopy() leaves the source untouched", (t) => {
  const source = sentRecording()
  const copy = copyOf(source)
  copy.audio.gaps.push({ atMs: 0, durationMs: 1, reason: "call" })
  t.is(source.audio.gaps.length, 1)
  t.is(source.conversation.id, "first-conversation")
  t.is(source.status, "uploaded")
})
