import test from "ava"
import { computeWordInitial } from "../computeWordInitial.js"

test("gives the first letter in upper case", (t) => {
  t.is(computeWordInitial("backlog"), "B")
  t.is(computeWordInitial("Kafka"), "K")
})

test("drops the accent", (t) => {
  t.is(computeWordInitial("Équipe"), "E")
})

test("files digits and symbols together", (t) => {
  t.is(computeWordInitial("3D"), "#")
  t.is(computeWordInitial(".NET"), "#")
  t.is(computeWordInitial(""), "#")
})
