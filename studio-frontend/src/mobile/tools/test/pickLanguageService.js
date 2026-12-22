import test from "ava"
import { computeLanguageServices } from "../computeLanguageServices.js"
import { pickLanguageService } from "../pickLanguageService.js"

const french = { serviceName: "french", order: 2, language: "fr-FR" }
const whisper = { serviceName: "whisper", order: 1, language: "*" }
const german = { serviceName: "german", order: 3, language: "de-DE" }
const services = [french, whisper, german]

test("computeLanguageServices() keeps the services listing or detecting the language", (t) => {
  t.deepEqual(computeLanguageServices(services, "fr"), [french, whisper])
  t.deepEqual(computeLanguageServices(services, "*"), [whisper])
})

test("pickLanguageService() keeps the preferred service when it can", (t) => {
  t.is(pickLanguageService(services, "fr", "whisper"), whisper)
})

test("pickLanguageService() prefers a service following the language to one detecting it", (t) => {
  t.is(pickLanguageService(services, "fr", null), french)
  t.is(pickLanguageService(services, "de", "french"), german)
})

test("pickLanguageService() detects when only detection can", (t) => {
  t.is(pickLanguageService(services, "it", "french"), whisper)
})

test("pickLanguageService() is null when no service can", (t) => {
  t.is(pickLanguageService([french], "de", null), null)
})
