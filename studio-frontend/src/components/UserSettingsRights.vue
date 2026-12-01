<template>
  <SettingsSection
    tag="form"
    :title="$t('user_settings.role_section.title')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateRoles"
    @reset="resetFields">
    <div class="flex col gap-small">
      <FormCheckbox
        :field="organization_initiator_field"
        v-model="organization_initiator_field.value" />
      <FormCheckbox
        :field="session_operator_field"
        v-model="session_operator_field.value" />
      <FormCheckbox
        :field="system_administrator_field"
        v-model="system_administrator_field.value" />
      <FormCheckbox
        :field="super_administrator_field"
        v-model="super_administrator_field.value" />
    </div>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { apiAdminUpdateUser } from "@/api/studio-api/admin.js"

import EMPTY_FIELD from "@/const/emptyField"

import {
  roleIsOrganizationInitiator,
  roleIsSessionOperator,
  roleIsSystemAdministrator,
  roleIsSuperAdministrator,
  computeRoleValue,
} from "@/tools/rights/platformRoles.js"

import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      fields: [
        "organization_initiator_field",
        "session_operator_field",
        "system_administrator_field",
        "super_administrator_field",
      ],
      saving: false,
      // Roles as saved, that the boxes start from. Kept here: the admin route
      // does not refresh userInfo once saved.
      savedRoles: this.computeSavedRoles(this.userInfo.role),
      organization_initiator_field: {
        ...EMPTY_FIELD,
        label: this.$t("platform_role.organization_initiator"),
        disabled: false,
      },
      session_operator_field: {
        ...EMPTY_FIELD,
        label: this.$t("platform_role.session_operator"),
        disabled: false,
      },
      system_administrator_field: {
        ...EMPTY_FIELD,
        label: this.$t("platform_role.system_administrator"),
        disabled: false,
      },
      super_administrator_field: {
        ...EMPTY_FIELD,
        label: this.$t("platform_role.super_administrator"),
        disabled: false,
      },
    }
  },
  created() {
    this.resetFields()
  },
  computed: {
    isDirty() {
      return this.fields.some(
        (name) => this[name].value !== this.savedRoles[name],
      )
    },
  },
  watch: {
    // A super administrator holds every other role
    "super_administrator_field.value"(isSuperAdministrator) {
      for (const name of [
        "system_administrator_field",
        "session_operator_field",
        "organization_initiator_field",
      ]) {
        if (isSuperAdministrator) this[name].value = true
        this[name].disabled = isSuperAdministrator
      }
    },
  },
  methods: {
    computeSavedRoles(role) {
      return {
        organization_initiator_field: roleIsOrganizationInitiator(role),
        session_operator_field: roleIsSessionOperator(role),
        system_administrator_field: roleIsSystemAdministrator(role),
        super_administrator_field: roleIsSuperAdministrator(role),
      }
    },
    resetFields() {
      for (const name of this.fields) {
        this[name].value = this.savedRoles[name]
      }
    },
    async updateRoles() {
      const role = computeRoleValue({
        USER: true,
        ORGANIZATION_INITIATOR: this.organization_initiator_field.value,
        SESSION_OPERATOR: this.session_operator_field.value,
        SYSTEM_ADMINISTRATOR: this.system_administrator_field.value,
        SUPER_ADMINISTRATOR: this.super_administrator_field.value,
      })

      this.saving = true
      const req = await apiAdminUpdateUser(this.userInfo._id, { role })
      this.saving = false

      if (req.status === "success") {
        this.savedRoles = this.computeSavedRoles(role)
        bus.$emit("app_notif", {
          status: "success",
          message: this.$t("user_settings.role_section.notif_success"),
        })
      } else {
        bus.$emit("app_notif", {
          status: "error",
          message: this.$t("user_settings.role_section.notif_error"),
        })
      }
    },
  },
  components: { FormCheckbox, SettingsSection },
}
</script>
