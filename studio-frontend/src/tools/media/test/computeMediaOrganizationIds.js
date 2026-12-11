import test from "ava"
import { computeMediaOrganizationIds } from "../computeMediaOrganizationIds.js"

test("lists each organization once, in order of appearance", (t) => {
  const medias = [
    { _id: "m1", organization: { organizationId: "orgB" } },
    { _id: "m2", organization: { organizationId: "orgA" } },
    { _id: "m3", organization: { organizationId: "orgB" } },
  ]
  t.deepEqual(computeMediaOrganizationIds(medias), ["orgB", "orgA"])
})

test("skips the medias that do not say their organization", (t) => {
  const medias = [
    { _id: "m1" },
    { _id: "m2", organization: {} },
    null,
    { _id: "m3", organization: { organizationId: "orgA" } },
  ]
  t.deepEqual(computeMediaOrganizationIds(medias), ["orgA"])
})

test("no medias, no organization", (t) => {
  t.deepEqual(computeMediaOrganizationIds([]), [])
})
