import { organizationStoreMixin } from "@/mixins/organizationStore.js"

// organizationStoreMixin for the mobile app: its routes carry no
// organization, a page shows the active workspace. A component handling an
// object of another organization (a conversation, a quick session)
// overrides organizationId with that object's instead.
export const workspaceOrganizationMixin = {
  mixins: [organizationStoreMixin],
  computed: {
    organizationId() {
      return this.$store.getters["mobileWorkspace/activeOrganizationId"]
    },
  },
}
