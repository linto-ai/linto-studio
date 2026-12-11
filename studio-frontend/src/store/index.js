import Vue from "vue"
import Vuex from "vuex"

import user from "./user"
import organizations from "./organizations"
import tags from "./tags"
import sessions from "./sessions"
import settings from "./settings"
import system from "./system"
import createMediaModule from "./modules/mediaModuleFactory"
import quickSession from "./quickSession"
import billing from "./billing"
import transcriptionCreate from "./transcriptionCreate"
import apiStatus from "./apiStatus"
import auth from "./auth"

Vue.use(Vuex)

export default new Vuex.Store({
  modules: {
    user,
    organizations,
    tags,
    quickSession,
    sessions,
    settings,
    system,
    billing,
    transcriptionCreate,
    apiStatus,
    auth,
    // Parent of the per-organization modules, registered at ["org", id] by
    // organizations/ensureOrganization
    org: { namespaced: true, state: () => ({}) },
    // Media lists spanning organizations, at favorites/conversations and
    // shared/conversations. Those of an organization live in its module
    // (org/<organizationId>/media/<list>).
    favorites: {
      namespaced: true,
      modules: {
        conversations: createMediaModule({
          organizationId: null,
          apiScope: "users/self/favorites",
          status: "done",
        }),
      },
    },
    shared: {
      namespaced: true,
      modules: {
        conversations: createMediaModule({
          organizationId: null,
          apiScope: "conversations/shared",
          status: "done",
        }),
      },
    },
  },
})
