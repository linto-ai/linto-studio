import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { permissionFlagsMixin } from "@/mixins/permissionFlags.js"

// Permissions of the host's organization: the host declares `organizationId`
// (a prop, or a computed returning the active organization or an object's).
// The permission-number helpers come from permissionFlagsMixin, included here.
export const organizationPermissionsMixin = {
  mixins: [permissionFlagsMixin],
  created() {
    if (import.meta.env.DEV && !("organizationId" in this)) {
      console.error(
        `[organizationPermissions] ${this.$options.name ?? this.$options.__file ?? "a component"} declares no organizationId`,
      )
    }
  },
  computed: {
    // Store of the host's organization, for the detail and the plan (SaaS
    // gates)
    permissionsOrganizationStore() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    // The module's detail first: a settings save refreshes it, not the list
    // entry. The list entry covers an organization without a module yet.
    organizationPermissions() {
      const organization =
        this.permissionsOrganizationStore.get("organization", null) ??
        this.$store.getters["organizations/getOrganizationById"](
          this.organizationId,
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
