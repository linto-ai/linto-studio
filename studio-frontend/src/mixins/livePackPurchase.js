import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"

// Who may buy live minutes, wherever the live credit runs out (the purchase
// itself is PackPurchaseModal). Read in the organization the live runs in:
// the host declares `organizationId` (see organizationStoreMixin), the
// session's organization for a host showing a session, the active one for a
// host creating one.
export const livePackPurchaseMixin = {
  mixins: [organizationStoreMixin],
  computed: {
    // Its admins only, and not while impersonating it, where it is read-only
    canBuyLivePack() {
      const isAdmin =
        this.$store.getters["organizations/getRoleInOrganization"](
          this.organizationId,
        ) === ORGANIZATION_ROLES.ADMINISTRATOR
      const isImpersonated =
        this.$store.getters["organizations/impersonatedOrganizationId"] ===
        this.organizationId
      return isAdmin && !isImpersonated
    },
  },
}
