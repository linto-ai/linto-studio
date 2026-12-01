<template>
  <SettingsSection
    variant="danger"
    :title="$t('organisation.danger_zone')"
    :subtitle="$t('organisation.sso.delete_subtitle')">
    <template #footer>
      <Alert
        variant="error"
        icon="trash"
        size="xs"
        :title="$t('organisation.sso.delete_modal.title')"
        :message="$t('organisation.sso.delete_modal.content')"
        @confirm="removeSso">
        <Button
          variant="secondary"
          intent="destructive"
          icon="trash"
          size="sm"
          :label="$t('organisation.sso.delete_button')" />
      </Alert>
    </template>
  </SettingsSection>
</template>

<script>
// Removal of the SSO configuration of an organization; emits deleted once
// done.
import { apiDeleteOrganisationSso } from "@/api/studio-api/organisation.js"

import Alert from "@/components/atoms/Alert.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  props: {
    organizationId: {
      type: String,
      required: true,
    },
  },
  methods: {
    async removeSso() {
      const req = await apiDeleteOrganisationSso(this.organizationId, {
        timeout: 3000,
        redirect: false,
        message: this.$t("organisation.sso.delete_success"),
      })
      if (req.status === "success") this.$emit("deleted")
    },
  },
  components: { Alert, SettingsSection },
}
</script>
