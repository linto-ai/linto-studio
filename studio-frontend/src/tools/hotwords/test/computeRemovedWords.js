import test from "ava"
import { computeRemovedWords } from "../computeRemovedWords.js"

test("adds the words gone from the dictionary", (t) => {
  t.deepEqual(computeRemovedWords(["Helm"], ["Kafka", "Redis"], ["Redis"]), [
    "Helm",
    "Kafka",
  ])
})

test("drops a restored word", (t) => {
  t.deepEqual(computeRemovedWords(["Helm"], ["Redis"], ["Redis", "Helm"]), [])
})

test("drops a word added again with another case", (t) => {
  t.deepEqual(computeRemovedWords(["Helm"], ["Redis"], ["Redis", "helm"]), [])
})

test("an addition removes nothing", (t) => {
  t.deepEqual(computeRemovedWords([], ["Redis"], ["Redis", "Kafka"]), [])
})
