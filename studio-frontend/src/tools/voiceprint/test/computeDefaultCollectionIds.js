import test from "ava"
import { computeDefaultCollectionIds } from "../computeDefaultCollectionIds.js"

test("identification starts on the organization collection", (t) => {
  const collections = [
    { _id: "board", type: "custom" },
    { _id: "org", type: "organization" },
  ]
  t.deepEqual(computeDefaultCollectionIds(collections), ["org"])
})

test("no organization collection, nothing checked", (t) => {
  t.deepEqual(
    computeDefaultCollectionIds([{ _id: "board", type: "custom" }]),
    [],
  )
  t.deepEqual(computeDefaultCollectionIds([]), [])
})
