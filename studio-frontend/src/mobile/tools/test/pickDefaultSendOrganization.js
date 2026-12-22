import test from "ava"
import { pickDefaultSendOrganization } from "../pickDefaultSendOrganization.js"

const ORGANIZATIONS = [{ id: "personal" }, { id: "team" }]

test("pickDefaultSendOrganization() keeps the organization open on the home screen", (t) => {
  t.is(pickDefaultSendOrganization(ORGANIZATIONS, "team"), "team")
})

test("pickDefaultSendOrganization() falls back to the first one the user can send to", (t) => {
  t.is(pickDefaultSendOrganization(ORGANIZATIONS, "read-only"), "personal")
  t.is(pickDefaultSendOrganization(ORGANIZATIONS, null), "personal")
})

test("pickDefaultSendOrganization() answers null when the user can send nowhere", (t) => {
  t.is(pickDefaultSendOrganization([], "team"), null)
})
