import test from "ava"
import { computePageOrganizationId } from "../computePageOrganizationId.js"

test("computePageOrganizationId() gives the route organization", (t) => {
  const route = { params: { organizationId: "a" }, meta: {} }
  t.is(computePageOrganizationId(route, "default"), "a")
})

test("computePageOrganizationId() gives the default one without route organization", (t) => {
  t.is(
    computePageOrganizationId({ params: {}, meta: {} }, "default"),
    "default",
  )
  t.is(computePageOrganizationId(undefined, "default"), "default")
})

test("computePageOrganizationId() ignores the inspected organization of the backoffice", (t) => {
  const route = {
    params: { organizationId: "inspected" },
    meta: { backoffice: true },
  }
  t.is(computePageOrganizationId(route, "default"), "default")
})
