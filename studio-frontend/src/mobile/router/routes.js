// Every route is private unless it carries meta.public. Routes carrying
// meta.upload or meta.live also need those rights in the active workspace
// (record-send: in the organization of its query when given). The guard
// (authGuard.js) reads these flags; views never check access themselves.
export const MOBILE_ROUTES = [
  {
    path: "/",
    name: "home",
    component: () => import("@/mobile/views/Home.vue"),
  },
  {
    path: "/login",
    name: "login",
    meta: { public: true },
    component: () => import("@/mobile/views/Login.vue"),
  },
  {
    path: "/api-unreachable",
    // API_UNREACHABLE_ROUTE (src/const/apiUnreachableRoute.js)
    name: "api-unreachable",
    meta: { public: true },
    component: () => import("@/mobile/views/ApiUnreachable.vue"),
  },
  {
    path: "/record",
    name: "record",
    meta: { upload: true },
    component: () => import("@/mobile/views/Record.vue"),
  },
  {
    // Query, optional: organization (id) and right (members right), from
    // the stop sheet or a recording's sheet in the library; without them,
    // the default organization and its remembered right.
    path: "/record/:recordingId/send",
    name: "record-send",
    meta: { upload: true },
    component: () => import("@/mobile/views/RecordSend.vue"),
  },
  {
    path: "/media/:folderId?",
    name: "media",
    component: () => import("@/mobile/views/Media.vue"),
  },
  {
    path: "/conversations/:conversationId",
    name: "conversation",
    component: () => import("@/mobile/views/Conversation.vue"),
  },
  {
    path: "/live",
    name: "live",
    meta: { live: true },
    component: () => import("@/mobile/views/LivePrepare.vue"),
  },
  {
    path: "/live/session",
    name: "live-session",
    meta: { live: true },
    component: () => import("@/mobile/views/LiveSession.vue"),
  },
  {
    path: "/components",
    name: "components",
    meta: { public: true },
    component: () => import("@/mobile/views/Components.vue"),
  },
  {
    path: "*",
    name: "not-found",
    meta: { public: true },
    component: () => import("@/mobile/views/NotFound.vue"),
  },
]
