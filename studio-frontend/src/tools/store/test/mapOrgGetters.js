import test from "ava"
import { mapOrgGetters } from "../mapOrgGetters.js"

function createFakeComponent() {
  const calls = []
  return {
    calls,
    org: {
      get(name, fallback) {
        calls.push([name, fallback])
        return `value of ${name}`
      },
    },
  }
}

test("a string maps to the getter of that name", (t) => {
  const component = createFakeComponent()
  const computed = mapOrgGetters({ organization: "organization" })
  t.is(computed.organization.call(component), "value of organization")
  t.deepEqual(component.calls, [["organization", undefined]])
})

test("an object passes its fallback", (t) => {
  const component = createFakeComponent()
  const computed = mapOrgGetters({
    members: { name: "members/list", fallback: [] },
  })
  computed.members.call(component)
  t.deepEqual(component.calls, [["members/list", []]])
})

test("every key becomes a computed", (t) => {
  const computed = mapOrgGetters({ a: "x", b: "y" })
  t.deepEqual(Object.keys(computed), ["a", "b"])
})
