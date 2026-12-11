import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

// Gives a component `org`, the accessor of its organization's store module.
// The organization is the route's by default. A component handling an object
// of another organization (a media, conversation or session) overrides
// `organizationId` with its own computed: component options win over the mixin.
// Do not add this mixin to components fed an inspected organization
// (backoffice, UpdateOrganization*): they keep their organizationId prop.
export const organizationStoreMixin = {
  computed: {
    organizationId() {
      return this.$route.params.organizationId
    },
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    orgReady() {
      return this.org.isReady()
    },
  },
  created() {
    if (import.meta.env.DEV && this.organizationId === undefined) {
      console.warn(
        `[organizationStore] ${this.$options.name ?? this.$options.__file ?? "a component"} has no organizationId`,
      )
    }
  },
}
