import { ORGANIZATION_PERMISSIONS } from "@/const/organizationPermissions"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { computeComponentOrganizationId } from "@/tools/store/computeComponentOrganizationId.js"

// Permissions of the host's organization (see orgaRoleMixin for which one)
export const organizationPermissionsMixin = {
  methods: {
    hasNoPermission(permission) {
      return permission === 0
    },
    hasPermission: (userRight, desiredRight) =>
      (userRight & desiredRight) == desiredRight,
    hasUploadPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.UPLOAD)
    },
    hasSummaryPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.SUMMARY)
    },
    hasSessionPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.SESSION)
    },
    hasMicrophonePermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.MICROPHONE)
    },
    hasBotPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.BOT)
    },
    hasSpeakerIdentificationPermission(permission) {
      return this.hasPermission(
        permission,
        ORGANIZATION_PERMISSIONS.SPEAKER_IDENTIFICATION,
      )
    },
    computePermissionsNumber({
      upload = false,
      summary = false,
      session = false,
      microphone = false,
      bot = false,
      speakerIdentification = false,
    }) {
      return (
        (upload ? ORGANIZATION_PERMISSIONS.UPLOAD : 0) +
        (summary ? ORGANIZATION_PERMISSIONS.SUMMARY : 0) +
        (session ? ORGANIZATION_PERMISSIONS.SESSION : 0) +
        (microphone ? ORGANIZATION_PERMISSIONS.MICROPHONE : 0) +
        (bot ? ORGANIZATION_PERMISSIONS.BOT : 0) +
        (speakerIdentification
          ? ORGANIZATION_PERMISSIONS.SPEAKER_IDENTIFICATION
          : 0)
      )
    },
  },
  computed: {
    // Same organization as orgaRoleMixin: the host's, else the route's, else
    // the default one
    permissionsOrganizationId() {
      return computeComponentOrganizationId(this)
    },
    // Its store, for the detail and the plan (SaaS gates)
    permissionsOrganizationStore() {
      return createOrganizationStoreAccessor(
        this.$store,
        this.permissionsOrganizationId,
      )
    },
    // The module's detail first: a settings save refreshes it, not the list
    // entry. The list entry covers an organization without a module yet.
    organizationPermissions() {
      const organization =
        this.permissionsOrganizationStore.get("organization", null) ??
        this.$store.getters["organizations/getOrganizationById"](
          this.permissionsOrganizationId,
        )
      return organization?.permissions ?? 0
    },
    canUploadInOrganization() {
      return this.hasUploadPermission(this.organizationPermissions)
    },
    canSummaryInOrganization() {
      return this.hasSummaryPermission(this.organizationPermissions)
    },
    // SaaS: also gated by the live.sessions entitlement (plans catalog).
    canSessionInOrganization() {
      if (!this.hasSessionPermission(this.organizationPermissions)) return false
      if (!this.$store.getters["apiStatus/isSaas"]) return true
      return this.permissionsOrganizationStore.get(
        "billing/can",
        () => false,
      )("live.sessions")
    },
    canMicrophoneInOrganization() {
      return this.hasMicrophonePermission(this.organizationPermissions)
    },
    canBotInOrganization() {
      return this.hasBotPermission(this.organizationPermissions)
    },
    // SaaS: a team organization that lost its plan transcribes nothing
    canStartConversationInOrganization() {
      if (this.permissionsOrganizationStore.get("billing/locked", false))
        return false
      return (
        this.canUploadInOrganization ||
        this.canSessionInOrganization ||
        this.canMicrophoneInOrganization ||
        this.canBotInOrganization
      )
    },
  },
}
