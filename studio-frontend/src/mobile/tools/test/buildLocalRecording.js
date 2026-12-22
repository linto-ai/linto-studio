import test from "ava"
import { buildLocalRecording } from "../buildLocalRecording.ts"

function build(fields = {}) {
  return buildLocalRecording({
    id: "rec-1",
    name: "Meeting",
    keepAudio: false,
    locale: "fr-FR",
    mimeType: "audio/webm",
    storage: { kind: "chunks" },
    createdAt: 42,
    ...fields,
  })
}

test("buildLocalRecording() starts with nothing recorded", (t) => {
  const recording = build()
  t.is(recording.status, "recording")
  t.is(recording.createdAt, 42)
  t.is(recording.locale, "fr-FR")
  t.false(recording.keepAudio)
  t.deepEqual(recording.audio, {
    storage: { kind: "chunks" },
    mimeType: "audio/webm",
    durationMs: 0,
    sizeBytes: 0,
    peakLevel: null,
    gaps: [],
    interruptedAt: null,
  })
})

test("buildLocalRecording() decides nothing about the sending", (t) => {
  t.deepEqual(build().conversation, {
    organizationId: null,
    transcription: null,
    sharing: null,
    id: null,
    sentAt: null,
    sendProgress: 0,
    sendError: null,
  })
})
