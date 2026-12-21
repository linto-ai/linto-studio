import test from "ava"
import { pickWords } from "../pickWords.js"

test("keeps the wanted words, in the spelling of the list", (t) => {
  t.deepEqual(pickWords(["linto", "Kafka", "École"], ["LinTO", "école"]), [
    "linto",
    "École",
  ])
})

test("ignores a wanted word missing from the list", (t) => {
  t.deepEqual(pickWords(["Kafka"], ["Redis"]), [])
})
