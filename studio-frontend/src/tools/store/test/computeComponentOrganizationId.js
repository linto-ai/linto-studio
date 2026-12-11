import test from "ava"
import { computeComponentOrganizationId } from "../computeComponentOrganizationId.js"

function createComponent({ organizationId, routeOrganizationId } = {}) {
  return {
    organizationId,
    $route: { params: { organizationId: routeOrganizationId } },
    $store: {
      getters: { "organizations/getDefaultOrganizationId": "default-org" },
    },
  }
}

test("the host's own organization wins", (t) => {
  const component = createComponent({
    organizationId: "media-org",
    routeOrganizationId: "route-org",
  })
  t.is(computeComponentOrganizationId(component), "media-org")
})

test("the route's organization without one of the host", (t) => {
  const component = createComponent({ routeOrganizationId: "route-org" })
  t.is(computeComponentOrganizationId(component), "route-org")
})

test("the default organization on an org-less page", (t) => {
  t.is(computeComponentOrganizationId(createComponent()), "default-org")
})

test("a null host organization falls back too", (t) => {
  const component = createComponent({
    organizationId: null,
    routeOrganizationId: "route-org",
  })
  t.is(computeComponentOrganizationId(component), "route-org")
})

test("no route at all reads the default organization", (t) => {
  const component = createComponent()
  delete component.$route
  t.is(computeComponentOrganizationId(component), "default-org")
})
