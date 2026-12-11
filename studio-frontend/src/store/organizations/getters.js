import { getUserRoleInOrganization } from "@/tools/rights/getUserRoleInOrganization"
import { orgDisplayName } from "@/tools/user/orgDisplayName"
import { ORGANIZATION_MEDIA_LISTS } from "@/const/mediaLists"
const getters = {
  getOrganizations(state) {
    return state.organizations
  },
  impersonatedOrganizationId(state) {
    return state.impersonatedOrganizationId
  },
  // The router stops the impersonation when leaving the impersonated
  // organization: while it is set, the pages shown are that organization's
  // (or org-less ones)
  isImpersonating(state) {
    return !!state.impersonatedOrganizationId
  },
  getOrganizationById: (state) => (id) => {
    return state.organizations[id]
  },
  // While impersonating, the impersonated organization: the pages without
  // organization (user settings) stay on it
  getDefaultOrganizationId(state, getters, rootState, rootGetters) {
    if (state.impersonatedOrganizationId) {
      return state.impersonatedOrganizationId
    }
    const favoriteOrgId = rootGetters["user/getFavoriteOrganizationId"]
    if (favoriteOrgId && state.organizations[favoriteOrgId]) {
      return favoriteOrgId
    }

    const lastVisited = state.lastVisitedOrganizationId
    if (lastVisited && state.organizations[lastVisited]) {
      return lastVisited
    }

    return Object.values(state.organizations)?.[0]?._id || null
  },
  getOrganizationsAsArray(state) {
    return Object.values(state.organizations)
  },
  // Same list as getOrganizationsAsArray, decorated with the current user's
  // perspective on each org (displayName, role, icon). Centralizes that so
  // components consuming a list of orgs never need to thread userId
  // themselves — see orgDisplayName.js / getUserRoleInOrganization.js.
  // `icon` is hardcoded on org.personal for now; a natural spot to switch to
  // an API-provided value later if org types become configurable.
  getOrganizationsWithUserContext(state, getters, rootState, rootGetters) {
    const userId = rootGetters["user/getUserId"]
    return getters.getOrganizationsAsArray.map((org) => ({
      ...org,
      displayName: orgDisplayName(org, userId),
      role: getUserRoleInOrganization(org, userId),
      icon: org.personal ? "house" : "buildings",
    }))
  },
  getOrganizationLength(state) {
    return Object.keys(state.organizations).length
  },
  // Role of the user in any organization: from the organization list, or
  // for the impersonated one (absent from the list) from its module's detail
  getRoleInOrganization:
    (state, getters, rootState, rootGetters) => (organizationId) => {
      const organization =
        getters.getOrganizationById(organizationId) ??
        rootState.org?.[organizationId]?.organization
      return getUserRoleInOrganization(
        organization,
        rootGetters["user/getUserId"],
      )
    },
  isInOrganization: (state) => (organizationId) => {
    return state.organizations[organizationId] !== undefined
  },
  getCurrentMediaList: (state) => {
    return state.currentMediaList
  },
  isOrganizationMediaList: (state) => {
    return ORGANIZATION_MEDIA_LISTS.includes(state.currentMediaList)
  },
}

export default getters
