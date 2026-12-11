import test from "ava"
import { computeMediaListStoreType } from "../computeMediaListStoreType.js"

test("an organization list lives under the organization's module", (t) => {
  t.is(computeMediaListStoreType("abc", "done"), "org/abc/media/done")
  t.is(computeMediaListStoreType("abc", "trash"), "org/abc/media/trash")
})

test("a user list spans organizations", (t) => {
  t.is(computeMediaListStoreType("abc", "favorites"), "favorites/conversations")
  t.is(computeMediaListStoreType("abc", "shared"), "shared/conversations")
})
