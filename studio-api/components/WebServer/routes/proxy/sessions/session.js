const proxyForwardParams = [
  { "body.owner": "payload.data.userId" },
  { "body.organizationId": "params.organizationId" },
]

const proxyListForwardParams = [
  ...proxyForwardParams,
  { "query.organizationId": "params.organizationId" },
]

const {
  storeSessionFromStop,
  storeQuickMeetingFromStop,
  settleStopWithoutConversation,
} = require(
  `${process.cwd()}/components/WebServer/controllers/session/conversation.js`,
)
const {
  forceQueryParams,
  createQuickMeeting,
  restrictQuickMeetingVisibilityUpdate,
  refuseQuickMeetingVisibility,
  checkManagedSession,
  hideOthersQuickMeeting,
  forwardSessionAlias,
  forwardSessionAliasPublic,
  checkTranscriberProfileAccess,
  afterProxyAccess,
  cleanPublicSessionContent,
  cleanPublicChannelContent,
  generatPublicToken,
  filterPrivateSessions,
  hideStreamEndpoints,
  checkTemplateMatchingOrganization,
  checkChannelsSecurityLevel,
  checkSessionMembersRight,
  chainBeforeResult,
  annotateSessionCaptions,
  attachOrganizationNotice,
} = require(
  `${process.cwd()}/components/WebServer/controllers/session/session.js`,
)

const PERMISSIONS = require(`${process.cwd()}/lib/dao/organization/permissions`)

module.exports = (webServer) => {
  return {
    basePath: "/api",
    proxyHost: process.env.SESSION_API_ENDPOINT,
    proxyPaths: [
      /*************************/
      /***** healthcheck *******/
      /*************************/
      {
        paths: [
          {
            path: "/healthcheck",
            method: ["get"],
          },
        ],
        disabled: true,
        requireAuth: false,
      },
      {
        //member access
        scrapPath: /^\/organizations\/[^/]+/,
        paths: [
          {
            path: "/organizations/:organizationId/transcriber_profiles",
            method: ["get"],
            executeAfterResult: [checkTranscriberProfileAccess],
          },
        ],
        requireAuth: true,
        requireOrganizationQuickMeetingAccess: true,
      },

      /*************************/
      /******* template  *******/
      /*************************/
      {
        //member access
        scrapPath: /^\/organizations\/[^/]+/,
        paths: [
          {
            path: "/organizations/:organizationId/templates",
            method: ["get"],
            forwardParams: proxyListForwardParams,
          },
          {
            path: "/organizations/:organizationId/templates",
            method: ["post"],
            forwardParams: proxyForwardParams,
          },
          {
            path: "/organizations/:organizationId/templates/:id",
            method: ["get"],
            forwardParams: proxyForwardParams,
            executeAfterResult: [afterProxyAccess],
          },
          {
            path: "/organizations/:organizationId/templates/:id",
            method: ["put"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkTemplateMatchingOrganization,
          },
          {
            path: "/organizations/:organizationId/templates/:id",
            method: ["delete"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkTemplateMatchingOrganization,
          },
        ],
        requireAuth: true,
        orgaPermissionAccess: PERMISSIONS.SESSION,
        requireOrganizationMeetingManagerAccess: true,
      },
      /*************************/
      /******** sessions *******/
      /*************************/
      {
        //public access
        scrapPath: /\/public/,
        paths: [
          {
            path: "/sessions/public/:id",
            method: ["get"],
            addParams: [{ "body.visibility": "public" }],
            executeBeforeResult: forwardSessionAliasPublic,
            executeAfterResult: [
              (jsonString) => {
                return cleanPublicSessionContent(jsonString)
              },
              (jsonString, req) => {
                return generatPublicToken(jsonString, req)
              },
              annotateSessionCaptions,
              attachOrganizationNotice,
            ],
          },
          {
            path: "/sessions/public/:id/channels/:channelId",
            method: ["get"],
            addParams: [{ "body.visibility": "public" }],
            executeBeforeResult: forwardSessionAliasPublic,
            executeAfterResult: [
              (jsonString) => {
                return cleanPublicChannelContent(jsonString)
              },
              annotateSessionCaptions,
            ],
          },
        ],
        requireAuth: false,
      },
      {
        //member access
        scrapPath: /^\/organizations\/[^/]+/,
        paths: [
          {
            path: "/organizations/:organizationId/sessions/:id",
            method: ["get"],
            executeBeforeResult: forwardSessionAlias,
            executeAfterResult: [
              afterProxyAccess,
              hideOthersQuickMeeting,
              hideStreamEndpoints,
              annotateSessionCaptions,
              attachOrganizationNotice,
            ],
            forwardParams: proxyForwardParams,
          },
          {
            path: "/organizations/:organizationId/sessions/:id/channels/:channelId",
            method: ["get"],
            executeBeforeResult: forwardSessionAlias,
            executeAfterResult: [
              afterProxyAccess,
              hideOthersQuickMeeting,
              hideStreamEndpoints,
              annotateSessionCaptions,
            ],
            forwardParams: proxyForwardParams,
          },
          {
            path: "/organizations/:organizationId/sessions",
            method: ["get"],
            forwardParams: proxyListForwardParams,
            executeAfterResult: [filterPrivateSessions, hideStreamEndpoints],
          },
        ],
        requireAuth: true,
        requireOrganizationMemberAccess: true,
      },
      {
        //quick meeting access
        scrapPath: /^\/users\/self/,
        paths: [
          {
            path: "/users/self/quickMeeting/",
            method: ["get"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: forceQueryParams,
            executeAfterResult: [hideStreamEndpoints],
          },
        ],
        requireAuth: true,
        rewrite: {
          fromPath: "/quickMeeting/",
          toPath: "/sessions/",
        },
      },
      {
        //quick meeting access (microphone)
        scrapPath: /^\/organizations\/[^/]+/,
        // SaaS: admission of the session on POST, decided by the plugin from
        // the requested channels. No-op in OSS.
        requireEntitlement: { liveAdmit: true, methods: ["post"] },
        paths: [
          {
            path: "/organizations/:organizationId/quickMeeting/",
            method: ["get"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: forceQueryParams,
            executeAfterResult: [hideStreamEndpoints],
          },
          {
            path: "/organizations/:organizationId/quickMeeting/",
            method: ["post"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: chainBeforeResult(
              checkSessionMembersRight,
              createQuickMeeting,
            ),
          },
          {
            path: "/organizations/:organizationId/quickMeeting/:id",
            method: ["delete"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: storeQuickMeetingFromStop.bind(webServer),
            executeAfterResult: [settleStopWithoutConversation],
          },
          {
            // Share (public) or stop sharing (user): no forwardParams, the
            // visibility is the only field sent
            path: "/organizations/:organizationId/quickMeeting/:id",
            method: ["patch"],
            executeBeforeResult: restrictQuickMeetingVisibilityUpdate,
          },
        ],
        requireAuth: true,
        orgaPermissionAccess: PERMISSIONS.MICROPHONE,
        requireOrganizationQuickMeetingAccess: true,
        rewrite: {
          fromPath: "/quickMeeting/",
          toPath: "/sessions/",
        },
      },
      {
        //bot access
        scrapPath: /^\/organizations\/[^/]+/,
        paths: [
          {
            path: "/organizations/:organizationId/bots",
            method: ["get", "post"],
            forwardParams: proxyListForwardParams,
          },
          {
            path: "/organizations/:organizationId/bots/:id",
            method: ["get", "delete"],
            forwardParams: proxyListForwardParams,
          },
        ],
        requireAuth: true,
        orgaPermissionAccess: PERMISSIONS.BOT,
        requireOrganizationQuickMeetingAccess: true,
      },
      {
        // Meeting Manager access
        scrapPath: /^\/organizations\/[^/]+/,
        // SaaS: gated by the live.sessions entitlement (plans catalog).
        requireEntitlement: { capability: "live.sessions", methods: ["post"] },
        paths: [
          {
            path: "/organizations/:organizationId/sessions/",
            method: ["post"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: chainBeforeResult(
              refuseQuickMeetingVisibility,
              checkSessionMembersRight,
              checkChannelsSecurityLevel,
            ),
          },
          {
            path: "/organizations/:organizationId/sessions/:id",
            method: ["put", "patch"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: chainBeforeResult(
              refuseQuickMeetingVisibility,
              checkManagedSession,
              checkSessionMembersRight,
            ),
          },
          {
            path: "/organizations/:organizationId/sessions/:id",
            method: ["delete"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: chainBeforeResult(
              checkManagedSession,
              storeSessionFromStop.bind(webServer),
            ),
            executeAfterResult: [settleStopWithoutConversation],
          },
          {
            path: "/organizations/:organizationId/sessions/:id/stop",
            method: ["put"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkManagedSession,
          },
          {
            path: "/organizations/:organizationId/sessions/:id/pause",
            method: ["put"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkManagedSession,
          },
          {
            path: "/organizations/:organizationId/sessions/:id/resume",
            method: ["put"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkManagedSession,
          },
          {
            path: "/organizations/:organizationId/sessions/:id/clear",
            method: ["put"],
            forwardParams: proxyForwardParams,
            executeBeforeResult: checkManagedSession,
          },
        ],
        requireAuth: true,
        orgaPermissionAccess: PERMISSIONS.SESSION,
        requireOrganizationMeetingManagerAccess: true,
      },
    ],
  }
}
