import test from "ava"
import { mapOrgActions } from "../mapOrgActions.js"

test("a method dispatches the named action with its payload", async (t) => {
  const calls = []
  const component = {
    org: {
      dispatch(name, payload) {
        calls.push([name, payload])
        return Promise.resolve(true)
      },
    },
  }
  const methods = mapOrgActions({ loadOrganization: "load" })
  t.true(await methods.loadOrganization.call(component, { force: true }))
  t.deepEqual(calls, [["load", { force: true }]])
})
