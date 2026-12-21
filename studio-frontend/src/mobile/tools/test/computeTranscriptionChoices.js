import test from "ava"
import { computeTranscriptionChoices } from "../computeTranscriptionChoices.js"

const services = [
  { serviceName: "a", order: 1, language: "en-US,fr-FR" },
  { serviceName: "b", order: 2, language: "de-DE,it-IT" },
  { serviceName: "whisper", order: 3, language: "*" },
]

test("computeTranscriptionChoices() restores the remembered service and language", (t) => {
  const choices = computeTranscriptionChoices(
    services,
    {
      serviceName: "b",
      language: "it-IT",
      diarization: false,
      speakerCount: 3,
      membersRight: 3,
      folderId: "f1",
    },
    "fr-FR",
  )
  t.deepEqual(choices, {
    serviceName: "b",
    language: "it",
    diarization: false,
    speakerCount: 3,
    voiceCollections: [],
    hotwordDictionaries: [],
    membersRight: 3,
    folderId: "f1",
  })
})

test("computeTranscriptionChoices() falls back to the app language", (t) => {
  const choices = computeTranscriptionChoices(services, null, "fr-FR")
  t.is(choices.serviceName, "a")
  t.is(choices.language, "fr")
  t.true(choices.diarization)
  t.is(choices.speakerCount, 0)
})

test("computeTranscriptionChoices() keeps the language and changes the service unable to take it", (t) => {
  const choices = computeTranscriptionChoices(
    services,
    { serviceName: "b", language: "fr-FR" },
    "en-US",
  )
  t.is(choices.language, "fr")
  t.is(choices.serviceName, "a")
})

test("computeTranscriptionChoices() detects when the app language is not offered", (t) => {
  const choices = computeTranscriptionChoices(services, null, "ja-JP")
  t.is(choices.language, "*")
  t.is(choices.serviceName, "whisper")
})

test("computeTranscriptionChoices() takes the first language when none other fits", (t) => {
  const choices = computeTranscriptionChoices(
    [services[1]],
    { serviceName: "b", language: "fr-FR" },
    "ja-JP",
  )
  t.is(choices.language, "de")
  t.is(choices.serviceName, "b")
})

test("computeTranscriptionChoices() starts on the organization collection", (t) => {
  const collections = [
    { _id: "board", type: "custom" },
    { _id: "org", type: "organization" },
  ]
  const choices = computeTranscriptionChoices(
    services,
    null,
    "fr-FR",
    collections,
  )
  t.deepEqual(choices.voiceCollections, ["org"])
})

test("computeTranscriptionChoices() has no service when none is offered", (t) => {
  const choices = computeTranscriptionChoices([], null, "fr-FR")
  t.is(choices.serviceName, null)
  t.is(choices.language, "*")
})
