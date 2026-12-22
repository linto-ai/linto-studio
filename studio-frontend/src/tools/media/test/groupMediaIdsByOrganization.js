import test from "ava"
import { groupMediaIdsByOrganization } from "../groupMediaIdsByOrganization.js"

const MEDIAS = [
  { _id: "m1", organization: { organizationId: "orgA" } },
  { _id: "m2", organization: { organizationId: "orgB" } },
  { _id: "m3", organization: { organizationId: "orgA" } },
  { _id: "m4" },
]

test("groups the ids by the organization of each media", (t) => {
  t.deepEqual(groupMediaIdsByOrganization(["m1", "m2", "m3"], MEDIAS, null), [
    { organizationId: "orgA", ids: ["m1", "m3"] },
    { organizationId: "orgB", ids: ["m2"] },
  ])
})

test("a media without organization goes to the default one", (t) => {
  t.deepEqual(groupMediaIdsByOrganization(["m4", "m1"], MEDIAS, "orgA"), [
    { organizationId: "orgA", ids: ["m4", "m1"] },
  ])
})

test("an unknown media without default goes to null", (t) => {
  t.deepEqual(groupMediaIdsByOrganization(["zz"], MEDIAS, null), [
    { organizationId: null, ids: ["zz"] },
  ])
})

test("no ids, no group", (t) => {
  t.deepEqual(groupMediaIdsByOrganization([], MEDIAS, "orgA"), [])
})
