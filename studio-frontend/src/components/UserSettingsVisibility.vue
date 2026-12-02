<template>
  <SettingsSection :title="$t('user_settings.profil_visibility.title')">
    <template #subtitle>
      <span>{{ $t("user_settings.profil_visibility.discoverability") }}</span>
      <span>{{ $t("user_settings.profil_visibility.description") }}</span>
    </template>
    <!-- Saved on each switch, without Save button -->
    <FormCheckbox
      :field="profilePrivate"
      @input="updateVisibility"
      switchDisplay />
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { mapActions } from "vuex"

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
      profilePrivate: {
        value: this.userInfo.private ?? false,
        valid: true,
        error: null,
        label: this.$t("user_settings.profil_visibility.label_private"),
      },
    }
  },
  methods: {
    ...mapActions("user", ["updateUser"]),
    async updateVisibility(value) {
      const req = await this.updateUser({ private: value })
      if (req.status === "success") {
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
  components: {
    FormCheckbox,
    SettingsSection,
  },
}
</script>
