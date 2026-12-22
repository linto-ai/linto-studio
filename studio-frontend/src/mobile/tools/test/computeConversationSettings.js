import test from "ava"
import { computeConversationSettings } from "../computeConversationSettings.ts"

const whisper = {
  serviceName: "whisper",
  model_type: "whisper",
  language: "fr-FR,en-US",
  endpoints: [{ endpoint: "/stt/transcribe" }],
  sub_services: {
    diarization: [
      { service_name: "pyannote", info: { speaker_identification: true } },
    ],
  },
}

const choices = {
  serviceName: "whisper",
  language: "en",
  diarization: true,
  speakerCount: 2,
  voiceCollections: ["c1"],
  hotwordDictionaries: ["d1"],
  membersRight: 3,
  folderId: "f1",
}

test("computeConversationSettings() turns the choices into request fields", (t) => {
  const { transcription, sharing } = computeConversationSettings(
    [whisper],
    choices,
    true,
  )
  t.is(transcription.serviceName, "whisper")
  t.is(transcription.endpoint, "stt/transcribe")
  t.is(transcription.lang, "en-US")
  t.true(transcription.transcriptionConfig.diarizationConfig.enableDiarization)
  t.is(transcription.transcriptionConfig.diarizationConfig.numberOfSpeaker, 2)
  t.deepEqual(transcription.speakerIdentificationCollections, ["c1"])
  t.deepEqual(transcription.hotwordDictionaries, ["d1"])
  t.false("diarization" in transcription)
  t.deepEqual(sharing, { membersRight: 3, folderId: "f1" })
})

test("computeConversationSettings() gives the service its own code of the language, or detection", (t) => {
  const detecting = { ...whisper, language: "*,fr-FR" }
  const lang = (language) =>
    computeConversationSettings([detecting], { ...choices, language }, true)
      .transcription.lang
  t.is(lang("fr"), "fr-FR")
  t.is(lang("it"), "*")
  t.is(lang("*"), "*")
})

test("computeConversationSettings() drops the voices the service cannot recognize", (t) => {
  const { transcription } = computeConversationSettings(
    [whisper],
    choices,
    false,
  )
  t.deepEqual(transcription.speakerIdentificationCollections, [])
})

test("computeConversationSettings() keeps the sharing without any service", (t) => {
  t.deepEqual(computeConversationSettings([], choices, true), {
    transcription: null,
    sharing: { membersRight: 3, folderId: "f1" },
  })
})
