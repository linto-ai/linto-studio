import { mapGetters } from "vuex"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { roleLabelsMixin } from "@/mixins/roleLabels.js"

// The user's role in the host's organization: the host declares
// `organizationId` (a prop, or a computed returning the active organization
// or an object's). Role labels come from roleLabelsMixin, included here.
export const orgaRoleMixin = {
  mixins: [roleLabelsMixin],
  created() {
    if (import.meta.env.DEV && !("organizationId" in this)) {
      console.error(
        `[orgaRole] ${this.$options.name ?? this.$options.__file ?? "a component"} declares no organizationId`,
      )
    }
  },
  methods: {
    isInOrganization(organizationId) {
      return this.$store.getters["organizations/isInOrganization"](
        organizationId,
      )
    },
  },
  computed: {
    ...mapGetters("organizations", {
      userOrganizations: "getOrganizationsAsArray",
    }),
    userRole() {
      return this.$store.getters["organizations/getRoleInOrganization"](
        this.organizationId,
      )
    },
    isMember() {
      return this.userRole === ORGANIZATION_ROLES.MEMBER
    },
    isUploader() {
      return this.userRole === ORGANIZATION_ROLES.UPLOADER
    },
    isQuickMeeting() {
      return this.userRole === ORGANIZATION_ROLES.QUICK_MEETING
    },
    isMeetingManager() {
      return this.userRole === ORGANIZATION_ROLES.SESSION_OPERATOR
    },
    isMaintainer() {
      return this.userRole === ORGANIZATION_ROLES.MAINTAINER
    },
    isAdmin() {
      return this.userRole === ORGANIZATION_ROLES.ADMINISTRATOR
    },
    isAtLeastMember() {
      return this.userRole >= ORGANIZATION_ROLES.MEMBER
    },
    isAtLeastUploader() {
      return this.userRole >= ORGANIZATION_ROLES.UPLOADER
    },
    isAtLeastQuickMeeting() {
      return this.userRole >= ORGANIZATION_ROLES.QUICK_MEETING
    },
    isAtLeastMeetingManager() {
      return this.userRole >= ORGANIZATION_ROLES.SESSION_OPERATOR
    },
    isAtLeastMaintainer() {
      return this.userRole >= ORGANIZATION_ROLES.MAINTAINER
    },
    currentRoleToString() {
      return this.roleToString(this.userRole)
    },
  },
}
