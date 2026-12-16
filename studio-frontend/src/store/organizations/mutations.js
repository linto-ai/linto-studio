import Vue from "vue"
import { ORGANIZATION_MEDIA_LISTS, USER_MEDIA_LISTS } from "@/const/mediaLists"

const mutations = {
  // Committed only by the desktop router and the mobileWorkspace store
  setActiveOrganizationId(state, organizationId) {
    state.activeOrganizationId = organizationId
  },
  // Updated in place: this runs on every navigation, and replacing the map
  // would wake every reader of any organization
  setOrganizationsFromList(state, organizationsList) {
    const listedIds = new Set(organizationsList.map((org) => org._id))
    for (const organizationId of Object.keys(state.organizations)) {
      if (!listedIds.has(organizationId)) {
        Vue.delete(state.organizations, organizationId)
      }
    }
    for (const organization of organizationsList) {
      // JSON from the API: same content, same serialization
      const isUnchanged =
        JSON.stringify(state.organizations[organization._id]) ===
        JSON.stringify(organization)
      if (!isUnchanged) {
        Vue.set(state.organizations, organization._id, organization)
      }
    }
  },
  setImpersonatedOrganizationId(state, organizationId) {
    state.impersonatedOrganizationId = organizationId
  },
  // The caller leaves the deleted organization's pages (full reload)
  deleteOrganization(state, id) {
    Vue.delete(state.organizations, id)
  },
  setCurrentMediaList(state, mediaList) {
    if (
      ORGANIZATION_MEDIA_LISTS.includes(mediaList) ||
      USER_MEDIA_LISTS.includes(mediaList)
    ) {
      state.currentMediaList = mediaList
    } else throw "Invalid media list value"
  },
}

export default mutations
