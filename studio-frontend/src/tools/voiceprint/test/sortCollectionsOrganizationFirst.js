import test from "ava"
import { sortCollectionsOrganizationFirst } from "../sortCollectionsOrganizationFirst.js"

const organization = { _id: "org", type: "organization" }
const board = { _id: "board", type: "custom" }
const team = { _id: "team", type: "custom" }

test("the organization collection comes first", (t) => {
  const ids = sortCollectionsOrganizationFirst([board, team, organization]).map(
    (collection) => collection._id,
  )
  t.deepEqual(ids, ["org", "board", "team"])
})

test("the other collections keep their order", (t) => {
  const ids = sortCollectionsOrganizationFirst([team, board]).map(
    (collection) => collection._id,
  )
  t.deepEqual(ids, ["team", "board"])
})

test("the given list is left untouched", (t) => {
  const collections = [board, organization]
  sortCollectionsOrganizationFirst(collections)
  t.deepEqual(collections, [board, organization])
})
