<template>
  <SettingsSection
    variant="danger"
    :title="$t('organisation.danger_zone')"
    :subtitle="$t('organisation.danger_zone_subtitle')">
    <Alert
      variant="error"
      icon="trash"
      size="xs"
      :title="$t('organisation.delete_modal.title')"
      :message="
        $t('organisation.delete_modal.content', {
          name: currentOrganization.name,
        })
      "
      @confirm="deleteOrganization">
      <Button
        variant="secondary"
        intent="destructive"
        size="sm"
        :label="$t('organisation.delete_organization')" />
    </Alert>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import SettingsSection from "@/components/molecules/SettingsSection.vue"
export default {
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {}
  },
  mounted() {},
  methods: {
    async deleteOrganization() {
      let res = await this.$store.dispatch(
        "organizations/deleteOrganization",
        this.currentOrganization._id,
      )
      if (res.status === "success") {
        this.$store.dispatch("system/addNotification", {
          message: this.$i18n.t("organisation.delete_success_message"),
          type: "success",
        })
        document.location.href = "/interface/explore"
      } else {
        this.$store.dispatch("system/addNotification", {
          message: this.$i18n.t("organisation.delete_error_message"),
          type: "error",
        })
      }
    },
  },
  components: { SettingsSection },
}
</script>
