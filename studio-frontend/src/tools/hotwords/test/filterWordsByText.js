import test from "ava"
import { filterWordsByText } from "../filterWordsByText.js"

const WORDS = ["Kafka", "Équipe", "speech-to-text"]

test("keeps every word without a search", (t) => {
  t.deepEqual(filterWordsByText(WORDS, ""), WORDS)
  t.deepEqual(filterWordsByText(WORDS, "  "), WORDS)
})

test("matches a part of a word, whatever the case and accents", (t) => {
  t.deepEqual(filterWordsByText(WORDS, "KAF"), ["Kafka"])
  t.deepEqual(filterWordsByText(WORDS, "equi"), ["Équipe"])
})

test("matches any of the searches between commas", (t) => {
  t.deepEqual(filterWordsByText(WORDS, "kafka, Redis, text"), [
    "Kafka",
    "speech-to-text",
  ])
})

test("gives nothing when no word matches", (t) => {
  t.deepEqual(filterWordsByText(WORDS, "Redis"), [])
})
