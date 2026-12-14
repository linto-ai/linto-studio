import { mapGetters } from "vuex"
import { userName } from "@/tools/user/userName"
import { computeInitials } from "@/mobile/tools/computeInitials.js"
import { orgDisplayName } from "@/tools/user/orgDisplayName"
import { getOrganizationRoleKey } from "@/mobile/tools/getOrganizationRoleKey.js"

// Everything a mobile page needs to display "who am I, in which org" (the
// active workspace). Keeps the store access in one place instead of every
// view. It declares no organizationId: each page declares its own.
export const currentUserMixin = {
  computed: {
    ...mapGetters("user", { userInfos: "getUserInfos", userId: "getUserId" }),
    ...mapGetters("mobileWorkspace", {
      workspaceOrganization: "activeOrganization",
      organizationRole: "activeRole",
    }),
    userName() {
      return userName(this.userInfos)
    },
    email() {
      return this.userInfos?.email ?? ""
    },
    initials() {
      return computeInitials(this.userName)
    },
    organizationName() {
      return orgDisplayName(this.workspaceOrganization, this.userId)
    },
    roleLabel() {
      const key = getOrganizationRoleKey(this.organizationRole)
      return this.$t(`organization_role.${key}`)
    },
  },
}
