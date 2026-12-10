import test from "ava"
import { computeCommonOrganizationId } from "../computeCommonOrganizationId.js"

function inOrganization(organizationId) {
  return { organization: { organizationId } }
}

test("returns null for an empty list", (t) => {
  t.is(computeCommonOrganizationId([]), null)
})

test("returns the organization shared by every conversation", (t) => {
  const conversations = [inOrganization("a"), inOrganization("a")]
  t.is(computeCommonOrganizationId(conversations), "a")
})

test("returns null when organizations differ", (t) => {
  const conversations = [inOrganization("a"), inOrganization("b")]
  t.is(computeCommonOrganizationId(conversations), null)
})

test("returns null when no conversation has an organization", (t) => {
  t.is(computeCommonOrganizationId([{}, {}]), null)
})
