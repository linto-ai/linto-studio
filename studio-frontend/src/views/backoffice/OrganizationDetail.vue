<template>
  <MainContentBackoffice :loading="loading">
    <template v-slot:header>
      <div class="flex1 flex align-center gap-small">
        <h1 v-if="organization" class="flex1">{{ organization.name }}</h1>
        <Button
          @click="viewAsOrganization(shownOrganizationId)"
          variant="tertiary"
          icon="eye"
          style="white-space: nowrap"
          :label="$t('impersonation.browse_button_label')" />
        <Button
          :to="{
            name: 'backoffice-activityList',
            query: { tab: 'sessions_kpi', org: shownOrganizationId },
          }"
          variant="tertiary"
          icon="chart-pie"
          style="white-space: nowrap"
          :label="$t('organisation.sessions_kpi_link')" />
      </div>
    </template>
    <SettingsPage v-if="organization">
      <UpdateOrganizationForm :organization="organization" />
      <UpdateOrganizationMediaRetention :organization="organization" />
      <UpdateOrganizationMatchingUsers :organization="organization" />
      <UpdateOrganizationPermissions :organization="organization" />
      <UpdateOrganizationSecurityLevel
        v-if="enableSecurityLevel"
        :organization="organization" />
      <UpdateOrganizationUsers
        :organization="organization"
        :userInfo="userInfo" />
      <UpdateOrganizationTranscriberProfiles
        :organizationId="shownOrganizationId" />
      <IsCloud>
        <BackofficeOrgOffer
          v-if="billing"
          :organizationId="shownOrganizationId"
          :billing="billing"
          @updated="fetchBilling" />
        <BackofficeOrgBilling
          :billing="billing"
          :loadFailed="billingLoadFailed" />
        <BackofficeOrgLiveCredits
          v-if="billing"
          :organizationId="shownOrganizationId"
          :lots="billing.lots || []"
          @updated="fetchBilling" />
      </IsCloud>
      <ApiTokenSettings :organizationId="shownOrganizationId" />
      <SettingsSection
        variant="danger"
        :title="$t('organisation.danger_zone')"
        :subtitle="$t('organisation.danger_zone_subtitle')">
        <template #footer>
          <Button
            @click="openDeleteModal"
            variant="secondary"
            intent="destructive"
            size="sm"
            icon="trash"
            :label="$t('organisation.delete_organization')" />
        </template>
      </SettingsSection>
    </SettingsPage>
    <ModalDeleteOrganization
      v-if="displayDeleteModal"
      :organization="organization"
      :organizationId="shownOrganizationId"
      @on-confirm="confirmDeletion"
      @on-cancel="closeDeleteModal" />
  </MainContentBackoffice>
</template>
<script>
import { mapGetters } from "vuex"
import { bus } from "@/main.js"
import { getEnv } from "@/tools/getEnv"

import { apiGetOrganizationById } from "@/api/studio-api/organisation.js"
import { apiAdminGetOrgBilling } from "@/api/studio-api/cloud.js"
import { platformRoleMixin } from "@/mixins/platformRole.js"
import { impersonationMixin } from "@/mixins/impersonation.js"

import MainContentBackoffice from "@/components/MainContentBackoffice.vue"
import UpdateOrganizationForm from "@/components/UpdateOrganizationForm.vue"
import UpdateOrganizationMediaRetention from "@/components/UpdateOrganizationMediaRetention.vue"
import UpdateOrganizationUsers from "@/components/UpdateOrganizationUsers.vue"
import ModalDeleteOrganization from "@/components/ModalDeleteOrganization.vue"
import UpdateOrganizationPermissions from "@/components/UpdateOrganizationPermissions.vue"
import UpdateOrganizationSecurityLevel from "@/components/UpdateOrganizationSecurityLevel.vue"
import UpdateOrganizationMatchingUsers from "@/components/UpdateOrganizationMatchingUsers.vue"
import UpdateOrganizationTranscriberProfiles from "@/components/UpdateOrganizationTranscriberProfiles.vue"
import ApiTokenSettings from "@/components/ApiTokenSettings.vue"
import Button from "@/components/atoms/Button.vue"
import IsCloud from "@/components/atoms/IsCloud.vue"
import BackofficeOrgBilling from "@/components-cloud/BackofficeOrgBilling.vue"
import BackofficeOrgOffer from "@/components-cloud/BackofficeOrgOffer.vue"
import BackofficeOrgLiveCredits from "@/components-cloud/BackofficeOrgLiveCredits.vue"
import SettingsPage from "@/components/molecules/SettingsPage.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  mixins: [platformRoleMixin, impersonationMixin],
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      loading: true,
      shownOrganizationId: this.$route.params.shownOrganizationId,
      organization: null,
      // GET /cloud/admin/orgs/:id, shared by the cloud sections
      billing: null,
      billingLoadFailed: false,
      displayDeleteModal: false,
    }
  },
  mounted() {
    if (!this.isAtLeastSystemAdministrator) {
      this.$router.push({ name: "not_found" })
    }
    bus.$on("user_orga_update", this.fetchOrganization)
    this.fetchOrganization()
    if (this.isSaas) this.fetchBilling()
  },
  beforeDestroy() {
    bus.$off("user_orga_update", this.fetchOrganization)
  },
  computed: {
    ...mapGetters("apiStatus", ["isSaas"]),
    enableSecurityLevel() {
      return getEnv("VUE_APP_ENABLE_SECURITY_LEVEL") === "true"
    },
  },
  methods: {
    // A reload after an edit replaces the data in place: unmounting the page
    // would reset every block and send the scroll back to the top.
    async fetchOrganization() {
      this.loading = this.organization === null
      this.organization = await apiGetOrganizationById(this.shownOrganizationId)
      this.loading = false
    },
    // sendRequest answers undefined on failure and raises nothing without a
    // notif: the billing section says it, instead of vanishing unexplained.
    async fetchBilling() {
      const billing = await apiAdminGetOrgBilling(this.shownOrganizationId)
      this.billingLoadFailed = !billing
      if (billing) this.billing = billing
    },
    closeDeleteModal() {
      this.displayDeleteModal = false
    },
    openDeleteModal() {
      this.displayDeleteModal = true
    },
    confirmDeletion() {
      this.$router.push({ name: "backoffice-organizationList" })
    },
  },
  components: {
    MainContentBackoffice,
    UpdateOrganizationForm,
    UpdateOrganizationMediaRetention,
    UpdateOrganizationUsers,
    UpdateOrganizationPermissions,
    UpdateOrganizationSecurityLevel,
    UpdateOrganizationTranscriberProfiles,
    UpdateOrganizationMatchingUsers,
    ModalDeleteOrganization,
    ApiTokenSettings,
    Button,
    IsCloud,
    BackofficeOrgBilling,
    BackofficeOrgOffer,
    BackofficeOrgLiveCredits,
    SettingsPage,
    SettingsSection,
  },
}
</script>
