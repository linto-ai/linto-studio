import test from "ava"
import { computeOrganizationStoreType } from "../computeOrganizationStoreType.js"

test("type is namespaced by organization", (t) => {
  t.is(computeOrganizationStoreType("abc", "isLoaded"), "org/abc/isLoaded")
})

test("type keeps a sub-module name", (t) => {
  t.is(
    computeOrganizationStoreType("abc", "members/list"),
    "org/abc/members/list",
  )
})
