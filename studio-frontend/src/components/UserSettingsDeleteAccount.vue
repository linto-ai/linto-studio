<template>
  <SettingsSection
    variant="danger"
    :title="$t('user_settings.delete_account.title')"
    :subtitle="$t('user_settings.delete_account.description')">
    <!-- Drawn by the popup manager: leaves the body empty, hence hidden -->
    <Modal
      v-model="isModalOpen"
      :title="$t('user_settings.delete_account.modal_title')"
      :withActionApply="false"
      withActionDelete
      :textActionDelete="$t('user_settings.delete_account.modal_action')"
      size="sm"
      @on-delete="deleteAccount">
      <p>{{ $t("user_settings.delete_account.modal_content") }}</p>
    </Modal>
    <template #footer>
      <Button
        :label="$t('user_settings.delete_account.button')"
        icon="trash"
        variant="secondary"
        intent="destructive"
        size="sm"
        @click="isModalOpen = true" />
    </template>
  </SettingsSection>
</template>
<script>
import Modal from "@/components/molecules/Modal.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  name: "UserSettingsDeleteAccount",
  components: { Modal, SettingsSection },
  data() {
    return { isModalOpen: false }
  },
  methods: {
    async deleteAccount() {
      const req = await this.$store.dispatch("user/deleteAccount")
      if (req.status === "success") {
        document.location.reload()
        return
      }
      this.$store.dispatch("system/addNotification", {
        message: this.$t("user_settings.delete_account.notif_error"),
        type: "error",
      })
    },
  },
}
</script>
