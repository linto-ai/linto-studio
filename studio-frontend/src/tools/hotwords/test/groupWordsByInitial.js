import test from "ava"
import { groupWordsByInitial } from "../groupWordsByInitial.js"

test("groups the words under their first letter, in order", (t) => {
  t.deepEqual(groupWordsByInitial(["Kafka", "backlog", "Ansible"], "fr-FR"), [
    { initial: "A", words: ["Ansible"] },
    { initial: "B", words: ["backlog"] },
    { initial: "K", words: ["Kafka"] },
  ])
})

test("orders a group whatever the case and accents", (t) => {
  t.deepEqual(groupWordsByInitial(["Ève", "Équipe", "epic"], "fr-FR"), [
    { initial: "E", words: ["epic", "Équipe", "Ève"] },
  ])
})

test("puts digits and symbols together, first", (t) => {
  t.deepEqual(groupWordsByInitial(["Ansible", "3D", ".NET"], "fr-FR"), [
    { initial: "#", words: [".NET", "3D"] },
    { initial: "A", words: ["Ansible"] },
  ])
})

test("leaves the given list as it is", (t) => {
  const words = ["b", "a"]
  groupWordsByInitial(words, "fr-FR")
  t.deepEqual(words, ["b", "a"])
})

test("no word gives no group", (t) => {
  t.deepEqual(groupWordsByInitial([], "fr-FR"), [])
})
