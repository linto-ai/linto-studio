<template>
  <SettingsSection
    variant="danger"
    :title="$t('user_settings.suspension_section.title')"
    :subtitle="$t('user_settings.suspension_section.subtitle')">
    <!-- Saved on each switch, without Save button -->
    <FormCheckbox
      switchDisplay
      :field="suspendField"
      @input="updateSuspension" />
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { apiAdminUpdateUser } from "@/api/studio-api/admin.js"

import EMPTY_FIELD from "@/const/emptyField"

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
      // Kept here: the admin route does not refresh userInfo once saved
      savedSuspend: !!this.userInfo.suspend,
      suspendField: {
        ...EMPTY_FIELD,
        value: !!this.userInfo.suspend,
        label: this.$t("platform_role.suspend"),
        disabled: false,
      },
    }
  },
  methods: {
    // The switch also reports the value given back after a failure: nothing
    // to save then
    async updateSuspension(suspend) {
      if (suspend === this.savedSuspend) return

      this.suspendField.value = suspend
      this.suspendField.disabled = true
      const req = await apiAdminUpdateUser(this.userInfo._id, { suspend })
      this.suspendField.disabled = false

      if (req.status === "success") {
        this.savedSuspend = suspend
        bus.$emit("app_notif", {
          status: "success",
          message: suspend
            ? this.$t("user_settings.suspension_section.notif_suspended")
            : this.$t("user_settings.suspension_section.notif_reactivated"),
        })
      } else {
        this.suspendField.value = this.savedSuspend
        bus.$emit("app_notif", {
          status: "error",
          message: this.$t("user_settings.suspension_section.notif_error"),
        })
      }
    },
  },
  components: { FormCheckbox, SettingsSection },
}
</script>
