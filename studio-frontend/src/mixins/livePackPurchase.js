import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"

// Who may buy live minutes, wherever the live credit runs out (the purchase
// itself is PackPurchaseModal). Read in the organization the live runs in
// (organizationId, see organizationStoreMixin): a host showing a session
// overrides it with the session's.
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
