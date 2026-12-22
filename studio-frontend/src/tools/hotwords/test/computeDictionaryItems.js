import test from "ava"
import { computeDictionaryItems } from "../computeDictionaryItems.js"

test("gives each dictionary its words as description", (t) => {
  t.deepEqual(
    computeDictionaryItems([
      { _id: "a", name: "Presidents", words: ["Macron", "Chirac"] },
    ]),
    [
      {
        id: "a",
        name: "Presidents",
        description: "Macron, Chirac",
        locked: false,
      },
    ],
  )
})

test("locks the favorite only", (t) => {
  t.deepEqual(
    computeDictionaryItems([
      { _id: "a", name: "Company", words: ["Linagora"], favorite: true },
      { _id: "b", name: "Tools", words: ["Krita"], favorite: false },
    ]).map(({ locked }) => locked),
    [true, false],
  )
})

test("leaves out an empty dictionary", (t) => {
  t.deepEqual(
    computeDictionaryItems([
      { _id: "a", name: "Empty", words: [] },
      { _id: "b", name: "Tools", words: ["Krita"] },
    ]).map(({ id }) => id),
    ["b"],
  )
})
