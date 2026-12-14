import i18n from "@/i18n"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"

const ROLES = [
  {
    name: i18n.t("organization_role.member"),
    description: i18n.t("organization_role.member_description"),
    value: ORGANIZATION_ROLES.MEMBER,
  },
  {
    name: i18n.t("organization_role.uploader"),
    description: i18n.t("organization_role.uploader_description"),
    value: ORGANIZATION_ROLES.UPLOADER,
  },
  {
    name: i18n.t("organization_role.quick_meeting"),
    description: i18n.t("organization_role.quick_meeting_description"),
    value: ORGANIZATION_ROLES.QUICK_MEETING,
  },
  {
    name: i18n.t("organization_role.session_operator"),
    description: i18n.t("organization_role.session_operator_description"),
    value: ORGANIZATION_ROLES.SESSION_OPERATOR,
  },
  {
    name: i18n.t("organization_role.maintainer"),
    description: i18n.t("organization_role.maintainer_description"),
    value: ORGANIZATION_ROLES.MAINTAINER,
  },
  {
    name: i18n.t("organization_role.administrator"),
    description: i18n.t("organization_role.administrator_description"),
    value: ORGANIZATION_ROLES.ADMINISTRATOR,
  },
]

const ROLES_INDEXED_BY_VALUE = ROLES.reduce((acc, role) => {
  acc[role.value] = role
  return acc
}, {})

// Labels of the organization roles, with no organization: for hosts that
// list or name roles (selectors, member tables) without acting on one.
export const roleLabelsMixin = {
  methods: {
    roleToString(role) {
      if (
        role > ORGANIZATION_ROLES.ADMINISTRATOR ||
        role < ORGANIZATION_ROLES.MEMBER
      )
        return this.$t("Unknown")
      return ROLES_INDEXED_BY_VALUE[role].name
    },
  },
  computed: {
    maxRoleValue() {
      return ORGANIZATION_ROLES.ADMINISTRATOR
    },
    userRoles() {
      return ROLES
    },
  },
}
