const debug = require("debug")(
  "linto:components:WebServer:routes:api:organization:organizations",
)
const { createOrganization, listSelfOrganization, getOrganization } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/organizations.js`,
)

const {
  listConversationFromOrganization,
  listTrashFromOrganization,
  restoreConversationFromOrganization,
  deleteTrashedConversationFromOrganization,
  emptyTrashFromOrganization,
  leaveSelfFromOrganization,
} = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/member.js`,
)

const PERMISSIONS = require(`${process.cwd()}/lib/dao/organization/permissions`)

const {
  addUserInOrganization,
  updateUserFromOrganization,
  deleteUserFromOrganization,
  deleteConversationFromOrganization,
  updateConversationOwner,
} = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/maintainer.js`,
)

const { getConversationMetrics } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/conversationMetrics.js`,
)

const { updateOrganization, deleteOrganization } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/admin.js`,
)

const { getSso, upsertSso, deleteSso } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/sso.js`,
)

const { getSessionNotice, updateSessionNotice } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/sessionNotice.js`,
)

const {
  createApiKey,
  listApiKeyFromOrga,
  getApiKey,
  refreshApiKey,
  deleteApiKey,
  updateApiKey,
  updateApiKeyPicture,
  deleteApiKeyPicture,
} = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/apiKey.js`,
)

const { transcribeReq } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/uploader/transcriptor.js`,
)

const { offlineReq } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/uploader/offline.js`,
)

const { importConversation } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/uploader/import.js`,
)

const { appendReq } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/uploader/append.js`,
)

module.exports = (webserver) => {
  return [
    /* No right*/
    {
      path: "/",
      method: "post",
      requireAuth: true,
      controller: createOrganization,
      requireOrganizationInitiatorAccess: true,
    },
    {
      path: "/",
      method: "get",
      requireAuth: true,
      controller: listSelfOrganization,
    },
    /*Member right */
    {
      path: "/:organizationId",
      method: "get",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: getOrganization,
    },
    {
      path: "/:organizationId/self",
      method: "delete",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: leaveSelfFromOrganization,
    },
    {
      path: "/:organizationId/conversations",
      method: "get",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: listConversationFromOrganization,
    },
    {
      path: "/:organizationId/trash",
      method: "get",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: listTrashFromOrganization,
    },
    {
      path: "/:organizationId/trash/restore",
      method: "post",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: restoreConversationFromOrganization,
    },
    {
      path: "/:organizationId/trash/conversations",
      method: "delete",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: deleteTrashedConversationFromOrganization,
    },
    {
      path: "/:organizationId/trash",
      method: "delete",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: emptyTrashFromOrganization,
    },

    /*Uploader right */
    {
      path: "/:organizationId/conversations/create",
      method: "post",
      requireAuth: true,
      requireOrganizationUploaderAccess: true,
      orgaPermissionAccess: PERMISSIONS.UPLOAD,
      controller: transcribeReq.bind(webserver),
    },
    {
      path: "/:organizationId/conversations/import",
      method: "post",
      requireAuth: true,
      requireOrganizationUploaderAccess: true,
      orgaPermissionAccess: PERMISSIONS.UPLOAD,
      controller: importConversation,
    },
    {
      path: "/:organizationId/conversations/:conversationId/regenerate",
      method: "get",
      requireAuth: true,
      requireOrganizationUploaderAccess: true,
      orgaPermissionAccess: PERMISSIONS.UPLOAD,
      controller: offlineReq,
    },
    {
      path: "/:organizationId/conversations/:conversationId/append",
      method: "post",
      requireAuth: true,
      requireConversationWriteAccess: true,
      requireOrganizationUploaderAccess: true,
      orgaPermissionAccess: PERMISSIONS.UPLOAD,
      controller: appendReq,
    },

    /* Maintainer right*/
    {
      path: "/:organizationId/users",
      method: "post",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      // SaaS: inviting a member is a Business capability. No-op in OSS.
      requireEntitlement: "collaboration",
      controller: addUserInOrganization,
    },
    {
      path: "/:organizationId/users",
      method: "patch",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      // SaaS: roles are frozen without a Business plan. No-op in OSS.
      requireEntitlement: "collaboration",
      controller: updateUserFromOrganization,
    },
    {
      path: "/:organizationId/users",
      method: "delete",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      controller: deleteUserFromOrganization,
    },
    {
      path: "/:organizationId/conversations",
      method: "delete",
      requireAuth: true,
      requireOrganizationMemberAccess: true,
      controller: deleteConversationFromOrganization.bind(webserver),
    },
    {
      path: "/:organizationId/conversations/:conversationId/owner",
      method: "patch",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      controller: updateConversationOwner,
    },
    {
      path: "/:organizationId/conversations/:conversationId/metrics",
      method: "get",
      requireAuth: true,
      requireConversationReadAccess: true,
      requireOrganizationMaintainerAccess: true,
      controller: getConversationMetrics,
    },

    /* Maintainer right: notice shown to the viewers of the organization's
       sessions. Gated by the SESSION permission only, not by the SaaS
       live.sessions entitlement: it is a compliance text, not a paid feature,
       and it only reaches viewers through sessions, whose creation is already
       gated. */
    {
      path: "/:organizationId/session-notice",
      method: "get",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      orgaPermissionAccess: PERMISSIONS.SESSION,
      controller: getSessionNotice,
    },
    {
      path: "/:organizationId/session-notice",
      method: "put",
      requireAuth: true,
      requireOrganizationMaintainerAccess: true,
      orgaPermissionAccess: PERMISSIONS.SESSION,
      controller: updateSessionNotice,
    },

    /* Admin right*/
    {
      path: "/:organizationId",
      method: "patch",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: updateOrganization,
    },
    {
      path: "/:organizationId",
      method: "delete",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: deleteOrganization,
    },

    /* Admin right: bring your own SSO. SaaS: Business only, no-op in OSS. */
    {
      path: "/:organizationId/sso",
      method: "get",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      requireEntitlement: "sso.custom",
      controller: getSso,
    },
    {
      path: "/:organizationId/sso",
      method: "put",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      requireEntitlement: "sso.custom",
      controller: upsertSso,
    },
    {
      path: "/:organizationId/sso",
      method: "delete",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      requireEntitlement: "sso.custom",
      controller: deleteSso,
    },

    /* Admin right M2M function*/

    {
      path: "/:organizationId/tokens",
      method: "post",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: createApiKey,
    },
    {
      path: "/:organizationId/tokens/",
      method: "get",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: listApiKeyFromOrga,
    },
    {
      path: "/:organizationId/tokens/:tokenId",
      method: "get",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: getApiKey,
    },
    {
      path: "/:organizationId/tokens/:tokenId",
      method: "put",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: refreshApiKey,
    },
    {
      path: "/:organizationId/tokens/:tokenId",
      method: "delete",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: deleteApiKey,
    },
    {
      path: "/:organizationId/tokens/:tokenId",
      method: "patch",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: updateApiKey,
    },
    {
      path: "/:organizationId/tokens/:tokenId/picture",
      method: "put",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: updateApiKeyPicture,
    },
    {
      path: "/:organizationId/tokens/:tokenId/picture",
      method: "delete",
      requireAuth: true,
      requireOrganizationAdminAccess: true,
      controller: deleteApiKeyPicture,
    },
  ]
}
