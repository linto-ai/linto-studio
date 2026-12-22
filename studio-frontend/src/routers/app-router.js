import Vue from "vue"
import Router from "vue-router"

import store from "@/store/index.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { apiGetUserRightFromConversation } from "@/api/studio-api/conversation"
import PUBLIC_ROUTES from "../const/publicRoutes"
import { customDebug } from "@/tools/customDebug.js"
import { generateId } from "@/tools/generateId.js"
import { isAtLeastSystemAdministrator } from "@/tools/rights/platformRoles.js"
import { computeSettingsTabRequest } from "@/tools/computeSettingsTabRequest.js"
import { TRANSCRIPTION_CREATE_QUERY_PARAM } from "@/const/transcriptionCreate.js"
import { computeTranscriptionCreateRequest } from "@/tools/transcriptionCreate/computeTranscriptionCreateRequest.js"
import { computeCheckoutReturn } from "@/tools/billing/computeCheckoutReturn.js"
import i18n from "@/i18n"
import { isUnreachableResult } from "@/tools/request/isUnreachableResult.js"
import { API_UNREACHABLE_ROUTE } from "@/const/apiUnreachableRoute.js"
import { buildApiUnreachableRoute } from "@/tools/buildApiUnreachableRoute.js"
import { setCookie } from "@/tools/auth/setCookie"
import { getCookie } from "@/tools/auth/getCookie"
import { pickDefaultOrganization } from "@/tools/organizations/pickDefaultOrganization.js"

// Route conventions, read by the guards and by code outside the pages.
//
// Reserved params: code outside the page reads them, never give them another
// meaning.
// - organizationId: the organization the page works in. Optional in the
//   URL: a route without it, or with an organization the user is not a
//   member of, is redirected to the active one (the impersonated one while
//   impersonating). Once the navigation is accepted, the guard makes it the
//   active organization (organizations/activeOrganizationId) and remembers
//   it in the "organizationScope" cookie: the router is the only writer of
//   the active organization on desktop. Routes without this param
//   (backoffice, /components) keep the active organization as it was.
// - shownOrganizationId: the organization a backoffice page shows. Not the
//   active organization, which stays the user's own.
// - folderId: the explorer folder; the guard fetches its tags.
// - conversationId: the guard checks the user's right on it
//   (conversationDetailPage).
// - conversationId, sessionId, userId, shownOrganizationId, subtitleId,
//   transcriberProfileId: entities the breadcrumb names (breadcrumb.entity,
//   see atoms/Breadcrumb.vue).
//
// Meta:
// - public: reachable without being authenticated.
// - authRoute: login or signup page; an authenticated user goes to the
//   explorer instead.
// - backoffice: platform administration page. Leaving for it ends the
//   impersonation; the active organization is kept.
// - mediaList: explorer list the page shows, "done" when absent.
// - mainListingPage: the page stops the global loader itself, once its list
//   is loaded.
// - sessionPage: not found when the deployment has no sessions.
// - publicView: the session is shown through its public link only, the way
//   an anonymous visitor sees it (read-only, no settings, full screen).
// - conversationDetailPage: checks the user's right on :conversationId,
//   before the organization. A conversation of an organization the user is
//   a member of is shown under that organization: the URL is replaced with
//   it when it differs or is missing.
// - breadcrumb: { label, parent, showInBreadcrumb, dynamic, entity }, see
//   atoms/Breadcrumb.vue.

const defaultComponents = {}

const componentsWithoutHeader = {}

// it's **not** a boolean do describe if the component is displayed or not
// it tells if the route params will be passed to the components as props
const defaultProps = {
  default: true,
  AppHeader: true,
}

Vue.use(Router)

function syncImpersonationState(to) {
  const impersonatedOrgId =
    store.getters["organizations/impersonatedOrganizationId"]
  if (!impersonatedOrgId) return

  const platformRole = store.getters["user/getUserPlatformRole"]
  const leavesImpersonatedOrg =
    to.meta?.backoffice ||
    (to.params.organizationId && to.params.organizationId !== impersonatedOrgId)

  if (!isAtLeastSystemAdministrator(platformRole) || leavesImpersonatedOrg) {
    store.dispatch("organizations/stopImpersonation")
  }
}

// One of the user's organizations: the one remembered in the cookie, else
// the favorite, else the personal space, else the first.
function computeSeededOrganizationId() {
  return pickDefaultOrganization(
    store.getters["organizations/getOrganizationsAsArray"],
    {
      userId: store.getters["user/getUserId"],
      rememberedId: getCookie("organizationScope") ?? null,
      favoriteId: store.getters["user/getFavoriteOrganizationId"],
    },
  )
}

// The organization a route without one works in: the active organization,
// kept on org-less routes, or a seeded one at boot, after an impersonation
// or once the user left it. Only computed: the guard commits it at its end,
// the page being left still reads the active organization meanwhile.
function computeFallbackOrganizationId() {
  const activeOrganizationId =
    store.getters["organizations/activeOrganizationId"]
  const isUsable =
    !!activeOrganizationId &&
    (store.getters["organizations/isInOrganization"](activeOrganizationId) ||
      activeOrganizationId ===
        store.getters["organizations/impersonatedOrganizationId"])
  return isUsable ? activeOrganizationId : computeSeededOrganizationId()
}

// The router is the only writer of the active organization on desktop, at
// the end of the guard. Remembered in a cookie for the next visit, except
// while impersonating: the admin's own organization stays remembered.
function commitActiveOrganization(organizationId) {
  store.commit("organizations/setActiveOrganizationId", organizationId)
  if (organizationId && !store.getters["organizations/isImpersonating"]) {
    setCookie("organizationScope", organizationId, 365)
  }
}

// Routes carrying an :organizationId param (optional or not); the others
// (backoffice, /components...) keep the active organization
function routeCarriesOrganization(to) {
  return to.matched.some((record) => record.path.includes(":organizationId"))
}

function notifyCreditsCheckoutReturn(status) {
  if (status === "success") {
    store.dispatch("system/showSuccess", i18n.t("billing.settings.pack_bought"))
  } else {
    store.dispatch("system/showInfo", i18n.t("billing.settings.pack_cancelled"))
  }
}

// Pages other than the explorer default to the organization medias
function setMediaListFromRoute(to) {
  store.commit("organizations/setCurrentMediaList", to.meta.mediaList || "done")
}

// The organization a navigation shows: the route's, or on org-less pages
// the fallback one (the active organization once the guard is over), which
// the menus and global modals read there. The guard fetches its tags.
function resolveNavigationOrganizationId(to, fallbackOrganizationId) {
  return to.params.organizationId ?? fallbackOrganizationId
}

// Tags of the organization a navigation shows: the folder's (with their
// media counts) and all of them for the explorer's filter. Nothing without
// an organization module (a user without organization).
function fetchOrganizationTags(organizationId, folderId) {
  const organizationStore = createOrganizationStoreAccessor(
    store,
    organizationId,
  )
  if (!organizationStore.isRegistered()) return Promise.resolve()
  return Promise.all([
    organizationStore.dispatch("tags/fetchTags", { folderId }),
    organizationStore.dispatch("tags/fetchAllTags"),
  ])
}

// A redirect replacing the URL asked for: an incomplete URL ("/",
// "/interface/explore", a conversation without its organization) must not
// stay in the history, a back to it re-enters the redirect. Back to such a
// URL resolves to the page already shown: vue-router aborts that duplicated
// navigation without afterEach, so the loader is stopped here.
function redirectReplacing(target, from, next) {
  const replacingTarget = { ...target, replace: true }
  if (router.resolve(replacingTarget).route.fullPath === from.fullPath) {
    store.dispatch("system/setIsLoading", false)
  }
  return next(replacingTarget)
}

// Retrying from the "API unreachable" page while the API is still down
// redirects to that very page: vue-router drops it as a duplicate and
// afterEach never stops the loader, so the navigation is canceled instead
// (as the other redirects of the guard do).
function redirectToApiUnreachable(to, from, next) {
  const target = buildApiUnreachableRoute(to)
  if (router.resolve(target).route.fullPath === from.fullPath) {
    store.dispatch("system/setIsLoading", false)
    return next(false)
  }
  return next(target)
}

// Helper functions for router guards
const authGuards = {
  isAuthenticated: () => {
    return store.getters["auth/isLoggedIn"]
  },

  async handleMagicLinkAuth(to, next) {
    const conversationId = to?.query?.conversationId
    const magicId = to?.params?.magicId

    const login = await store.dispatch("auth/loginWithMagicLink", magicId)
    if (login.status === "success") {
      let redirect = conversationId
        ? { path: "/interface/conversations/" + conversationId }
        : { name: "inbox" }

      return next(redirect)
    } else {
      return next({ name: "magic-link-error" })
    }
  },

  // The user, or null once the navigation is redirected: to login when the
  // session is refused, to the "API unreachable" page when nothing answered
  // (no reason to sign the user out).
  async checkUserAuth(next, to, from) {
    const reqUser = await store.dispatch("user/fetchUser")
    switch (true) {
      case reqUser?.status === "success":
        return reqUser
      case isUnreachableResult(reqUser):
        store.dispatch("apiStatus/markUnreachable", reqUser)
        redirectToApiUnreachable(to, from, next)
        return null
      default: {
        await store.dispatch("auth/logout")
        // Full page load: the websocket opened with the refused token at boot
        // (App.vue) must not live on into the login page.
        const login = router.resolve({
          name: "login",
          query: { next: from.query.next || to.fullPath },
        })
        window.location.href = login.href
        return null
      }
    }
  },

  // The route's organization, checked and ensured. A route without one, or
  // with an organization the user is not a member of, goes to the fallback
  // organization (the impersonated one while impersonating).
  async handleOrganizationScope(to, fallbackOrganizationId) {
    const impersonatedOrganizationId =
      store.getters["organizations/impersonatedOrganizationId"]
    const routeOrganizationId = to.params.organizationId

    switch (true) {
      case !routeCarriesOrganization(to):
        await store.dispatch(
          "organizations/ensureOrganization",
          fallbackOrganizationId,
        )
        return { redirect: false }
      // the impersonated org is absent from the user's organization list
      case !!impersonatedOrganizationId &&
        routeOrganizationId === impersonatedOrganizationId:
        await store.dispatch(
          "organizations/ensureOrganization",
          impersonatedOrganizationId,
        )
        return { redirect: false }
      case !routeOrganizationId ||
        !store.getters["organizations/isInOrganization"](routeOrganizationId):
        return {
          redirect: true,
          nextRoute: {
            ...to,
            params: {
              ...to.params,
              organizationId:
                impersonatedOrganizationId || fallbackOrganizationId,
            },
          },
        }
      default:
        await store.dispatch(
          "organizations/ensureOrganization",
          routeOrganizationId,
        )
        return { redirect: false }
    }
  },

  async checkQuickSession(to) {
    if (to.name === "quick session") {
      await store.dispatch("quickSession/loadQuickSession")
      const quickSession = store.getters["quickSession/quickSession"]
      if (!quickSession) {
        return { redirect: true, nextRoute: { name: "not_found" } }
      }
      // Shown under its own organization: the sessions feed (App.vue)
      // follows the route's organization, and the end of the quick session
      // is only broadcast to it.
      const organizationId = quickSession.organizationId
      const isMember =
        store.getters["organizations/getOrganizationById"](organizationId) !==
        undefined
      if (isMember && to.params.organizationId !== organizationId) {
        return {
          redirect: true,
          nextRoute: { ...to, params: { ...to.params, organizationId } },
        }
      }
    } else {
      store.dispatch("quickSession/loadQuickSession").catch(() => {})
    }
    return { redirect: false }
  },

  // The user's right on the conversation, and the route to show it under
  // its own organization when the user is a member of it (a favorite or
  // shared conversation opened from another organization, an old link
  // without organization). Otherwise the route's organization stays.
  async checkConversationAccess(to) {
    if (!to.meta?.conversationDetailPage) {
      return { hasAccess: true, redirect: false }
    }
    const conversationRights = await apiGetUserRightFromConversation(
      to.params.conversationId,
    )
    if (!(conversationRights?.right > 0)) {
      return { hasAccess: false, redirect: false }
    }
    const conversationOrganizationId = conversationRights.organizationId
    const isMember = store.getters["organizations/isInOrganization"](
      conversationOrganizationId,
    )
    if (isMember && to.params.organizationId !== conversationOrganizationId) {
      return {
        hasAccess: true,
        redirect: true,
        nextRoute: {
          ...to,
          params: { ...to.params, organizationId: conversationOrganizationId },
        },
      }
    }
    return { hasAccess: true, redirect: false }
  },
}

let router = new Router({
  mode: "history",
  routes: [
    { path: "/", redirect: { name: "explore" } },
    { path: "/interface", redirect: { name: "explore" } },
    // BACKOFFICE ROUTES
    {
      path: "/backoffice",
      name: "backoffice",
      components: {
        default: () => import("../views/backoffice/Home.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.backoffice",
          parent: null,
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/activity",
      name: "backoffice-activityList",
      components: {
        default: () => import("../views/backoffice/ActivityList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.activities",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/users",
      name: "backoffice-userList",
      components: {
        default: () => import("../views/backoffice/UserList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.users",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/tokens",
      name: "backoffice-tokenList",
      components: {
        default: () => import("../views/backoffice/TokenList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.tokens",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/users/:userId",
      name: "backoffice-userDetail",
      components: {
        default: () => import("../views/backoffice/UserDetail.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "",
          parent: "backoffice-userList",
          dynamic: true,
          entity: "user",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/organizations",
      name: "backoffice-organizationList",
      components: {
        default: () => import("../views/backoffice/OrganizationList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.organizations",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/organizations/:shownOrganizationId",
      name: "backoffice-organizationDetail",
      components: {
        default: () => import("../views/backoffice/OrganizationDetail.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "",
          parent: "backoffice-organizationList",
          dynamic: true,
          entity: "organization",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/transcriberProfiles",
      name: "backoffice-transcriberProfilesList",
      components: {
        default: () =>
          import("../views/backoffice/TranscriberProfilesList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.transcriberProfiles",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/transcriberProfiles/:transcriberProfileId",
      name: "backoffice-transcriberProfileDetail",
      components: {
        default: () =>
          import("../views/backoffice/TranscriberProfileDetail.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "",
          parent: "backoffice-transcriberProfilesList",
          dynamic: true,
          entity: "transcriberProfile",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/sessions",
      name: "backoffice-sessionList",
      components: {
        default: () => import("../views/backoffice/SessionList.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.sessions",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/backoffice/components",
      name: "backoffice-components",
      components: {
        default: () => import("../views/components.vue"),
        ...defaultComponents,
      },
      meta: {
        backoffice: true,
        breadcrumb: {
          label: "breadcrumb.components",
          parent: "backoffice",
          showInBreadcrumb: true,
        },
      },
    },
    // PUBLIC ROUTES
    {
      path: "/interface/api-unreachable",
      name: API_UNREACHABLE_ROUTE,
      components: {
        default: () => import("../views/ApiUnreachable.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/interface/404",
      name: "not_found",
      components: {
        default: () => import("../views/404.vue"),
        ...defaultComponents,
      },
      meta: {
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/components",
      name: "components",
      components: {
        default: () => import("../views/components.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/login",
      name: "login",
      components: {
        default: () => import("../views/Login.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/login/oidc",
      name: "oidc-login",
      components: {
        default: () => import("../views/oidc.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/create-account",
      name: "create-account",
      components: {
        default: () => import("../views/CreateAccount.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/reset-password",
      name: "reset-password",
      components: {
        default: () => import("../views/ResetPassword.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/magiclink-auth/:magicId",
      name: "magic-link-login",
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/magiclink-auth-invalid",
      name: "magic-link-error",
      components: {
        default: () => import("../views/ResetPasswordLogin.vue"),
        ...componentsWithoutHeader,
      },
      meta: {
        public: true,
        authRoute: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },

    // PRIVATE ROUTES FOR MAIN APP
    {
      path: "/interface/:organizationId?/inbox",
      name: "inbox",
      redirect: (to) => {
        return { name: "explore", params: to.params }
      },
    },
    {
      path: "/interface/:organizationId?/explore/:folderId?",
      name: "explore",
      components: {
        default: () => import("../views/NextExplore.vue"),
        ...defaultComponents,
        favorites: false,
      },
      props: {
        ...defaultProps,
      },
      meta: {
        mainListingPage: true,
        breadcrumb: {
          label: "breadcrumb.explore",
          parent: null,
          showInBreadcrumb: true,
        },
      },
    },
    // Favorites and shared list medias of every organization; the one in
    // the URL is the sidebar's (folders, settings). Optional like the other
    // pages: an old /interface/favorites bookmark lands on the active
    // organization (handleOrganizationScope).
    {
      path: "/interface/:organizationId?/favorites",
      name: "explore-favorites",
      components: {
        default: () => import("../views/NextExplore.vue"),
        ...defaultComponents,
      },
      props: {
        ...defaultProps,
      },
      meta: {
        mainListingPage: true,
        breadcrumb: {
          label: "breadcrumb.favorites",
          parent: null,
          showInBreadcrumb: true,
        },
        mediaList: "favorites",
      },
    },
    {
      path: "/interface/:organizationId?/shared",
      name: "explore-shared",
      components: {
        default: () => import("../views/NextExplore.vue"),
        ...defaultComponents,
      },
      props: {
        ...defaultProps,
      },
      meta: {
        mainListingPage: true,
        breadcrumb: {
          label: "breadcrumb.shared",
          parent: null,
          showInBreadcrumb: true,
        },
        mediaList: "shared",
      },
    },
    {
      path: "/interface/:organizationId?/processing",
      name: "explore-processing",
      components: {
        default: () => import("../views/NextExplore.vue"),
        ...defaultComponents,
      },
      props: {
        ...defaultProps,
        default: { processing: true },
      },
      meta: {
        mainListingPage: true,
        breadcrumb: {
          label: "breadcrumb.processing",
          parent: null,
          showInBreadcrumb: true,
        },
        mediaList: "processing",
      },
    },
    {
      path: "/interface/:organizationId?/trash",
      name: "explore-trash",
      components: {
        default: () => import("../views/NextExplore.vue"),
        ...defaultComponents,
      },
      props: {
        ...defaultProps,
      },
      meta: {
        mainListingPage: true,
        breadcrumb: {
          label: "breadcrumb.trash",
          parent: null,
          showInBreadcrumb: true,
        },
        mediaList: "trash",
      },
    },
    {
      path: "/interface/:organizationId?/sessionsList",
      name: "sessionsList",
      components: {
        default: () => import("../views/SessionsList.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        sessionPage: true,
        breadcrumb: {
          label: "breadcrumb.sessions",
          parent: "explore",
          showInBreadcrumb: true,
        },
      },
    },
    {
      // legacy creation page removed: keep old bookmarks working
      path: "/interface/:organizationId?/conversations/create",
      redirect: (to) =>
        to.query.template
          ? { name: "sessions create", params: to.params, query: to.query }
          : {
              name: "explore",
              params: to.params,
              query: { [TRANSCRIPTION_CREATE_QUERY_PARAM]: null },
            },
    },
    {
      // legacy overview page removed: keep old bookmarks working
      path: "/interface/:organizationId?/conversations/:conversationId",
      redirect: (to) => ({
        name: "conversations transcription",
        params: to.params,
      }),
    },
    {
      path: "/interface/:organizationId?/conversations/:conversationId/transcription",
      name: "conversations transcription",
      components: {
        default: () => import("../views/ConversationsTranscription.vue"),
        ...componentsWithoutHeader,
      },
      props: defaultProps,
      meta: {
        conversationDetailPage: true,
        breadcrumb: {
          label: "breadcrumb.transcription",
          parent: "explore",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/interface/:organizationId?/conversations/:conversationId/subtitles",
      name: "conversations subtitles",
      components: {
        default: () => import("../views/ConversationsSubtitlesMenu.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        conversationDetailPage: true,
        breadcrumb: {
          label: "breadcrumb.subtitles",
          parent: "explore",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/interface/:organizationId?/conversations/:conversationId/subtitles/:subtitleId",
      name: "conversations subtitle",
      components: {
        default: () => import("../views/ConversationsSubtitle.vue"),
        ...componentsWithoutHeader,
      },
      props: defaultProps,
      meta: {
        conversationDetailPage: true,
        breadcrumb: {
          label: "",
          parent: "explore",
          dynamic: true,
          entity: "subtitle",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/interface/:organizationId?/sessions/create",
      name: "sessions create",
      components: {
        default: () => import("../views/SessionsCreate.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        sessionPage: true,
        breadcrumb: {
          label: "breadcrumb.createSession",
          parent: "sessionsList",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/interface/:organizationId?/sessions/:sessionId",
      name: "sessions live",
      components: {
        default: () => import("../views/SessionLive.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        public: true,
        sessionPage: true,
        breadcrumb: {
          label: "",
          parent: "sessionsList",
          dynamic: true,
          entity: "session",
          showInBreadcrumb: true,
        },
      },
    },
    {
      // The link a quick session is shared with: the live page as any
      // visitor sees it, even an organization member
      path: "/live/:sessionId",
      name: "session public view",
      components: {
        default: () => import("../views/SessionLive.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        public: true,
        publicView: true,
        sessionPage: true,
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
    {
      path: "/interface/:organizationId?/sessions/:sessionId/settings",
      name: "sessions settings",
      components: {
        default: () => import("../views/SessionSettings.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        public: false,
        sessionPage: true,
        breadcrumb: {
          label: "breadcrumb.sessionSettings",
          parent: "sessions live",
          showInBreadcrumb: true,
        },
      },
    },
    {
      path: "/interface/:organizationId?/quick-session",
      name: "quick session",
      components: {
        default: () => import("../views/QuickSession.vue"),
        ...defaultComponents,
      },
      props: defaultProps,
      meta: {
        public: true,
        sessionPage: true,
        breadcrumb: {
          label: "breadcrumb.quickSession",
          parent: "explore",
          showInBreadcrumb: true,
        },
      },
    },
    // {
    //   path: "/interface/:organizationId?/tags/settings",
    //   name: "tags settings",
    //   components: {
    //     default: () => import("../views/ManageTags.vue"),
    //     ...defaultComponents,
    //   },
    //   props: defaultProps,
    // },
    {
      path: "*",
      name: "not_found_redirect",
      component: () => import("../views/404.vue"),
      props: {
        default: false,
        AppHeader: false,
      },
      meta: {
        breadcrumb: {
          showInBreadcrumb: false,
        },
      },
    },
  ],
})

router.afterEach((to, from) => {
  // Here rather than in the guard: the media list changes with the route,
  // not while the previous page is still shown
  setMediaListFromRoute(to)
  store.dispatch("transcriptionCreate/openRequestedModal")
  if (!to?.meta?.mainListingPage) {
    // for media listing, loader is stopped by the page when all requests are done
    store.dispatch("system/setIsLoading", false)
  }
})

router.beforeEach(async (to, from, next) => {
  store.dispatch("system/setIsLoading", true)
  const randomId = generateId()
  const routerDebug = customDebug("vue:debug:router:" + randomId)

  document.nextRoute = to
  document.prevRoute = from

  try {
    routerDebug("beforeEach from", from.fullPath, "to", to.fullPath)

    // Short-circuit: same explore route, same org, only folderId changes
    if (
      from.name === "explore" &&
      to.name === "explore" &&
      from.params.organizationId === to.params.organizationId &&
      from.params.folderId !== to.params.folderId
    ) {
      await fetchOrganizationTags(
        to.params.organizationId,
        to.params.folderId ?? null,
      )
      //store.dispatch("system/setIsLoading", false)
      routerDebug("Short-circuit folder navigation")
      return next()
    }

    // Redirect to 404
    if (to.name === "not_found_redirect") {
      return next({ name: "not_found" })
    }

    // if 404, minimal router logic to avoid any loop crash
    if (to.name === "not_found") {
      return next()
    }

    // The API answers first, login included: otherwise each page fails on
    // its own requests, or waits for them (an address out of reach never
    // answers).
    if (to.name === API_UNREACHABLE_ROUTE) {
      return next()
    }
    if (!(await store.dispatch("apiStatus/check"))) {
      return redirectToApiUnreachable(to, from, next)
    }

    // The deployment features are known from here on (GET /features).
    const enableSession = store.getters["apiStatus/hasSession"]

    // Redirect to 404 if sessions are disabled but trying to access session page
    if (!enableSession && to.meta?.sessionPage) {
      return next({ name: "not_found" })
    }

    // Handle magic link authentication
    if (to.name === "magic-link-login") {
      return await authGuards.handleMagicLinkAuth(to, next)
    }

    // Handle non-authenticated users
    if (!authGuards.isAuthenticated()) {
      if (to.meta?.public) {
        return next()
      } else {
        return next({
          name: "login",
          query: { next: from.query.next || to.fullPath },
        })
      }
    }

    // User is authenticated

    // ?settings=<tab> opens the settings modal on that tab (Stripe return
    // URLs, cross-org links). Consumed here and dropped from the URL, so the
    // redirected navigation runs the regular guard once.
    const settingsTabRequest = computeSettingsTabRequest(to.query)
    if (settingsTabRequest) {
      store.dispatch("settings/openModalOnTab", settingsTabRequest.tab)
      const cleanRoute = { ...to, query: settingsTabRequest.query }
      // Already on that page (e.g. a link to the current org): redirecting
      // would be aborted as redundant and afterEach would never stop the
      // loader, so cancel the navigation instead.
      if (router.resolve(cleanRoute).route.fullPath === from.fullPath) {
        store.dispatch("system/setIsLoading", false)
        return next(false)
      }
      return next({ ...cleanRoute, replace: true })
    }

    // ?new_transcription reopens the modal after a pack purchase. Asked for
    // here, opened once the navigation is over: the modal closes on a route
    // change.
    const transcriptionCreateRequest = computeTranscriptionCreateRequest(
      to.query,
    )
    if (transcriptionCreateRequest) {
      store.dispatch("transcriptionCreate/requestModal")
      return next({
        ...to,
        query: transcriptionCreateRequest.query,
        replace: true,
      })
    }

    // Back from a pack Checkout (?type=credits&status=success|cancel),
    // wherever it was bought from: told here, and dropped from the URL.
    const checkoutReturn = computeCheckoutReturn(to.query)
    if (checkoutReturn?.type === "credits") {
      notifyCreditsCheckoutReturn(checkoutReturn.status)
      const cleanRoute = { ...to, query: checkoutReturn.query }
      if (router.resolve(cleanRoute).route.fullPath === from.fullPath) {
        store.dispatch("system/setIsLoading", false)
        return next(false)
      }
      return next({ ...cleanRoute, replace: true })
    }

    // Fetch user data
    routerDebug("Fetching user data")
    const reqUser = await authGuards.checkUserAuth(next, to, from)
    if (!reqUser) {
      return
    }
    routerDebug("User fetched")

    // Fetch organizations
    await store.dispatch("organizations/fetchOrganizations")
    routerDebug("Organizations fetched")

    // Preload the billing plan catalog once per session (cloud only) so
    // OnboardingWizard and the billing pages never show their own spinner
    // for it — it rides the same global loader as organizations/tags.
    if (
      store.getters["apiStatus/isSaas"] &&
      store.getters["billing/plans"].length === 0
    ) {
      await store.dispatch("billing/fetchPlans")
      routerDebug("Billing plans fetched")
    }

    syncImpersonationState(to)
    // After the impersonation is settled: the impersonated organization is
    // no longer usable once it ended
    const fallbackOrganizationId = computeFallbackOrganizationId()

    // raw id, not the getter: the impersonated org scope is not set yet here
    if (
      store.getters["organizations/getOrganizationLength"] === 0 &&
      !store.getters["organizations/impersonatedOrganizationId"] &&
      !store.getters["system/isImpersonatingUser"]
    ) {
      routerDebug("No organization")

      const platformRole = store.getters["user/getUserPlatformRole"]

      // Redirect to login if user is not admin else go to backoffice
      if (platformRole <= 1) {
        await store.dispatch("auth/logout")
        const next_url = from.query.next || to.fullPath
        window.location.href = `/login?error=no_organization&next=${encodeURIComponent(next_url)}`
        return
      } else {
        if (to.meta?.backoffice) {
          commitActiveOrganization(fallbackOrganizationId)
          return next()
        }

        return next({ name: "backoffice" })
      }
    }

    // Handle direct "next" query parameter
    if (from.query.next && from.query.next !== to.fullPath) {
      routerDebug("Redirect to next", from.query.next)
      return next(from.query.next)
    }

    // Redirect auth routes to main app
    if (
      to.fullPath === "/" ||
      to.fullPath === "/interface" ||
      to.meta?.authRoute
    ) {
      routerDebug("Redirect to explore from auth route or root")
      return next({ name: "explore", replace: true })
    }

    // Before the organization scope: a conversation is shown under its own
    // organization when the user is a member of it
    const conversationAccess = await authGuards.checkConversationAccess(to)
    if (!conversationAccess.hasAccess) {
      routerDebug("User has no right > redirect to not found")
      return next({ name: "not_found" })
    }
    if (conversationAccess.redirect) {
      routerDebug("Redirect to the conversation's organization")
      return redirectReplacing(conversationAccess.nextRoute, from, next)
    }

    // Handle organization scope
    const orgScopeResult = await authGuards.handleOrganizationScope(
      to,
      fallbackOrganizationId,
    )
    if (orgScopeResult.redirect) {
      routerDebug("Redirect to the active organization")
      return redirectReplacing(orgScopeResult.nextRoute, from, next)
    }

    // Fetch tags scoped to the target folder + all org tags for header selector
    const tagFolderId =
      to.params.folderId || (to.name === "explore" ? null : undefined)
    await fetchOrganizationTags(
      resolveNavigationOrganizationId(to, fallbackOrganizationId),
      tagFolderId,
    )
    routerDebug("Tags fetched")

    if (to.name === "explore-favorites") {
      await store.dispatch("tags/fetchFavoritesTags")
      routerDebug("Favorites tags fetched")
    }
    if (to.name === "explore-shared") {
      await store.dispatch("tags/fetchSharedTags")
      routerDebug("Shared tags fetched")
    }

    // Check for quick session
    if (enableSession) {
      const quickSessionResult = await authGuards.checkQuickSession(to)
      if (quickSessionResult.redirect) {
        return next(quickSessionResult.nextRoute)
      }
    }

    // All checks passed: the route's organization, checked above, becomes
    // the active one; an org-less route keeps the fallback one. The only
    // commit of the guard, so the page being left never follows an
    // organization that is neither shown nor the destination.
    commitActiveOrganization(
      resolveNavigationOrganizationId(to, fallbackOrganizationId),
    )
    routerDebug("All checks passed > next")
    return next()
  } catch (error) {
    console.error(error)
    routerDebug("Error > redirect to not found")
    // wait 1 s
    await new Promise((resolve) => setTimeout(resolve, 1000))
    // stop loader
    store.dispatch("system/setIsLoading", false)
    // redirect to 404 page
    return next({ name: "not_found" })
  }
})
export default router
