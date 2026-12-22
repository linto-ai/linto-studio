import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

// Gives a component `org`, the accessor of its organization's store module.
// The host declares `organizationId`: a prop given by its parent, or a
// computed returning the active organization (organizations/
// activeOrganizationId) or the organization of the object it handles (a
// media, conversation or session). No default: a forgotten declaration
// would silently read another organization.
export const organizationStoreMixin = {
  computed: {
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    orgReady() {
      return this.org.isReady()
    },
  },
  created() {
    if (import.meta.env.DEV && !("organizationId" in this)) {
      console.error(
        `[organizationStore] ${this.$options.name ?? this.$options.__file ?? "a component"} declares no organizationId`,
      )
    }
  },
}
