<template>
  <SettingsSection
    tag="form"
    :title="$t('user_settings.change_password_label')"
    :dirty="isDirty"
    :saving="saving"
    @submit="update"
    @reset="resetFields">
    <FormInput :field="newPassword" v-model="newPassword.value" />
    <FormInput :field="newPasswordConfirm" v-model="newPasswordConfirm.value" />
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { mapActions } from "vuex"

import EMPTY_FIELD from "@/const/emptyField"

import { apiAdminUpdateUser } from "@/api/studio-api/admin.js"
import { testPassword } from "@/tools/fields/testPassword.js"
import { testPasswordConfirm } from "@/tools/fields/testPasswordConfirm.js"

import FormInput from "@/components/molecules/FormInput.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
    isAdminPage: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      saving: false,
      newPassword: {
        ...EMPTY_FIELD,
        type: "password",
        autocomplete: "new-password",
        label: this.$t("user_settings.new_password_label"),
      },
      newPasswordConfirm: {
        ...EMPTY_FIELD,
        type: "password",
        autocomplete: "new-password",
        label: this.$t("user_settings.new_password_confirmation_label"),
      },
    }
  },
  computed: {
    isDirty() {
      return !!this.newPassword.value || !!this.newPasswordConfirm.value
    },
  },
  methods: {
    ...mapActions("user", ["updateUser"]),
    resetFields() {
      for (const field of [this.newPassword, this.newPasswordConfirm]) {
        field.value = ""
        field.error = null
        field.valid = false
      }
    },
    async update() {
      const t = (key) => this.$t(key)
      testPassword(this.newPassword, t)
      testPasswordConfirm(this.newPasswordConfirm, this.newPassword, t)
      if (!this.newPassword.valid || !this.newPasswordConfirm.valid) return

      const payload = { password: this.newPassword.value }
      this.saving = true
      const req = this.isAdminPage
        ? await apiAdminUpdateUser(this.userInfo._id, payload)
        : await this.updateUser(payload)
      this.saving = false

      if (req.status === "success") {
        this.resetFields()
        bus.$emit("app_notif", {
          status: "success",
          message: this.$t("user_settings.notif_success"),
        })
      } else {
        bus.$emit("app_notif", {
          status: "error",
          message: this.$t("user_settings.notif_error"),
        })
      }
    },
  },
  components: { FormInput, SettingsSection },
}
</script>
