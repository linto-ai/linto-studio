import test from "ava"
import { computeOrganizationModulePath } from "../computeOrganizationModulePath.js"

test("module path is under the org root", (t) => {
  t.deepEqual(computeOrganizationModulePath("abc"), ["org", "abc"])
})
