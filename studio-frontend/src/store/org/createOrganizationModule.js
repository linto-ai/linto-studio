import { apiGetOrganizationById } from "@/api/studio-api/organisation"
import { orgDisplayName } from "@/tools/user/orgDisplayName"
import { createBillingModule } from "./billing/createBillingModule.js"
import { createFoldersModule } from "./folders/createFoldersModule.js"
import { createHotwordDictionariesModule } from "./hotwords/createHotwordDictionariesModule.js"
import { createMediaListsModule } from "./media/createMediaListsModule.js"
import { createMembersModule } from "./members/createMembersModule.js"
import { createTagsModule } from "./tags/createTagsModule.js"
import { createVoiceprintsModule } from "./voiceprints/createVoiceprintsModule.js"

// Store module of one organization, registered at ["org", organizationId] by
// organizations/ensureOrganization. The id lives in the closure: nothing in
// here reads the "current organization".
export function createOrganizationModule(organizationId) {
  return {
    namespaced: true,
    // Registered with the organization in one call: each registration
    // rebuilds every getter
    modules: {
      billing: createBillingModule(organizationId),
      folders: createFoldersModule(organizationId),
      hotwords: createHotwordDictionariesModule(organizationId),
      media: createMediaListsModule(organizationId),
      members: createMembersModule(organizationId),
      tags: createTagsModule(organizationId),
      voiceprints: createVoiceprintsModule(organizationId),
    },
    // A function: one fresh state per organization
    state: () => ({
      organization: null,
      // idle | loading | ready | error
      status: "idle",
      // Last detail request sent: an older response landing late (a
      // background refresh started before a save) must not overwrite it
      loadRequest: 0,
    }),
    getters: {
      organization(state) {
        return state.organization
      },
      // "My space" for the user's own personal organization
      displayName(state, getters, rootState, rootGetters) {
        return orgDisplayName(state.organization, rootGetters["user/getUserId"])
      },
      status(state) {
        return state.status
      },
      isLoaded(state) {
        return state.organization !== null
      },
    },
    mutations: {
      setOrganization(state, organization) {
        state.organization = organization
      },
      setStatus(state, status) {
        state.status = status
      },
      startLoadRequest(state) {
        state.loadRequest += 1
      },
    },
    actions: {
      // Resolves to whether the detail is available; a failure keeps the
      // previous detail (a background refresh must not blank the page)
      async load({ commit, state }) {
        commit("startLoadRequest")
        const request = state.loadRequest
        commit("setStatus", "loading")
        try {
          const organization = await apiGetOrganizationById(organizationId)
          // A later request owns the state now
          if (request !== state.loadRequest) return state.organization !== null
          if (!organization) {
            commit("setStatus", "error")
            return false
          }
          commit("setOrganization", organization)
          commit("setStatus", "ready")
          return true
        } catch (error) {
          console.error(`Organization ${organizationId} load failed`, error)
          if (request !== state.loadRequest) return state.organization !== null
          commit("setStatus", "error")
          return false
        }
      },
      // After a save: never joins a load in flight, which may have been sent
      // before the save; being the latest request, it wins over that one
      async refresh({ dispatch }) {
        return dispatch("load")
      },
    },
  }
}
