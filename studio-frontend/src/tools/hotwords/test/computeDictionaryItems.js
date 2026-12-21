import test from "ava"
import { computeDictionaryItems } from "../computeDictionaryItems.js"

test("gives each dictionary its words as description", (t) => {
  t.deepEqual(
    computeDictionaryItems([
      { _id: "a", name: "Presidents", words: ["Macron", "Chirac"] },
    ]),
    [{ id: "a", name: "Presidents", description: "Macron, Chirac" }],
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
