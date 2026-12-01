<template>
  <SettingsPage>
    <Loading v-if="loading" block />
    <template v-else>
      <SettingsSection
        tag="form"
        :title="$t('organisation.sso.title')"
        :dirty="isDirty"
        :saving="saving"
        @submit="saveSso"
        @reset="resetFields">
        <FormCheckbox
          :field="enabled"
          v-model="enabled.value"
          :disabled="!isConfigured"
          :disabledReason="$t('organisation.sso.enabled_disabled_reason')"
          switchDisplay />

        <FormInput :field="issuerUrl" v-model="issuerUrl.value" />

        <FormInput :field="clientId" v-model="clientId.value" />

        <FormInput
          :field="clientSecret"
          v-model="clientSecret.value"
          type="password"
          autocomplete="new-password"
          :placeholder="clientSecretPlaceholder" />

        <FormInput :field="scope" v-model="scope.value" />

        <FormInput :field="emailDomains" v-model="emailDomains.value" />

        <!-- Read-only, not disabled: it has to be selected and copied -->
        <FormInput :field="callbackUrl" readonly code />

        <DisclosureBlock
          v-model="advancedOpen"
          :summary="$t('organisation.sso.advanced_title')">
          <p class="field-hint no-margin">
            {{ $t("organisation.sso.advanced_hint") }}
          </p>
          <FormInput
            :field="authorizationUrl"
            v-model="authorizationUrl.value" />
          <FormInput :field="tokenUrl" v-model="tokenUrl.value" />
          <FormInput :field="userInfoUrl" v-model="userInfoUrl.value" />
        </DisclosureBlock>
      </SettingsSection>

      <UpdateOrganizationSsoDeletion
        v-if="isConfigured"
        :organizationId="organizationId"
        @deleted="applyConfig({ sso: null })" />
    </template>
  </SettingsPage>
</template>

<script>
import { formsMixin } from "@/mixins/forms.js"

import EMPTY_FIELD from "@/const/emptyField"

import { testContent } from "@/tools/fields/testContent"
import { testHttpsUrl } from "@/tools/fields/testHttpsUrl"
import { testEmailDomains } from "@/tools/fields/testEmailDomains"
import { testOidcScope } from "@/tools/fields/testOidcScope"
import { buildSsoPayload } from "@/tools/buildSsoPayload"

import {
  apiGetOrganisationSso,
  apiUpdateOrganisationSso,
} from "@/api/studio-api/organisation.js"

import FormInput from "@/components/molecules/FormInput.vue"
import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import DisclosureBlock from "@/components/molecules/DisclosureBlock.vue"
import SettingsPage from "@/components/molecules/SettingsPage.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"
import UpdateOrganizationSsoDeletion from "@/components/UpdateOrganizationSsoDeletion.vue"
// Loading is registered globally by the atoms plugin (components/atoms/index.js).

const DEFAULT_SCOPE = "openid, email, profile"
const TEXT_FIELDS = [
  "issuerUrl",
  "clientId",
  "clientSecret",
  "scope",
  "emailDomains",
  "authorizationUrl",
  "tokenUrl",
  "userInfoUrl",
]
// Override the automatic discovery: folded unless one is filled in
const ADVANCED_FIELDS = ["authorizationUrl", "tokenUrl", "userInfoUrl"]

export default {
  mixins: [formsMixin],
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      fields: TEXT_FIELDS,
      loading: true,
      saving: false,
      isConfigured: false,
      advancedOpen: false,
      // Values of the fields as saved, that Cancel brings back. The secret is
      // never sent back by the API: empty means "keep the stored one".
      savedValues: {},
      enabled: {
        ...EMPTY_FIELD,
        value: false,
        label: this.$t("organisation.sso.enabled_label"),
      },
      issuerUrl: {
        ...EMPTY_FIELD,
        required: true,
        label: this.$t("organisation.sso.issuer_url_label"),
        testField: testHttpsUrl,
      },
      clientId: {
        ...EMPTY_FIELD,
        required: true,
        label: this.$t("organisation.sso.client_id_label"),
        testField: testContent,
      },
      clientSecret: {
        ...EMPTY_FIELD,
        required: true,
        label: this.$t("organisation.sso.client_secret_label"),
      },
      scope: {
        ...EMPTY_FIELD,
        value: DEFAULT_SCOPE,
        required: true,
        label: this.$t("organisation.sso.scope_label"),
        testField: testOidcScope,
      },
      // Optional here: the API falls back to the organization matching email
      emailDomains: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.sso.email_domains_label"),
        testField: testEmailDomains,
      },
      callbackUrl: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.sso.callback_url_label"),
      },
      authorizationUrl: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.sso.authorization_url_label"),
        testField: testHttpsUrl,
      },
      tokenUrl: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.sso.token_url_label"),
        testField: testHttpsUrl,
      },
      userInfoUrl: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.sso.user_info_url_label"),
        testField: testHttpsUrl,
      },
    }
  },
  computed: {
    organizationId() {
      return this.currentOrganization._id
    },
    clientSecretPlaceholder() {
      if (!this.isConfigured) return ""
      return this.$t("organisation.sso.client_secret_kept_placeholder")
    },
    isDirty() {
      return Object.entries(this.formValues()).some(
        ([name, value]) => value !== this.savedValues[name],
      )
    },
  },
  // Defaults until the configuration is loaded, so that Save and Cancel
  // compare against something even if loading fails
  created() {
    this.applyConfig({ sso: null })
  },
  async mounted() {
    await this.fetchSso()
  },
  methods: {
    async fetchSso() {
      const req = await apiGetOrganisationSso(this.organizationId)
      if (req.status === "success") this.applyConfig(req.data)
      this.loading = false
      return req.data
    },
    // Without a configuration (none yet, or just removed) the fields start
    // from the defaults
    applyConfig({ callbackUrl, sso }) {
      if (callbackUrl) this.callbackUrl.value = callbackUrl
      const config = sso ?? null
      this.isConfigured = config !== null
      this.clientSecret.required = !this.isConfigured
      this.savedValues = {
        enabled: config ? config.enabled !== false : false,
        issuerUrl: config?.issuerUrl ?? "",
        clientId: config?.clientId ?? "",
        clientSecret: "",
        scope: config ? (config.scope ?? []).join(", ") : DEFAULT_SCOPE,
        emailDomains: (config?.emailDomains ?? []).join(", "),
        authorizationUrl: config?.authorizationUrl ?? "",
        tokenUrl: config?.tokenUrl ?? "",
        userInfoUrl: config?.userInfoUrl ?? "",
      }
      this.resetFields()
      if (ADVANCED_FIELDS.some((name) => this.savedValues[name])) {
        this.advancedOpen = true
      }
    },
    resetFields() {
      this.enabled.value = this.savedValues.enabled
      for (const name of TEXT_FIELDS) {
        this[name].value = this.savedValues[name]
        this[name].error = null
      }
    },
    formValues() {
      const values = { enabled: this.enabled.value }
      for (const name of TEXT_FIELDS) values[name] = this[name].value
      return values
    },
    async saveSso() {
      if (!this.testFields()) {
        // An error in a folded field would not be seen
        if (ADVANCED_FIELDS.some((name) => this[name].error)) {
          this.advancedOpen = true
        }
        return
      }

      // A new configuration is saved enabled; the switch only applies
      // afterwards.
      const values = this.formValues()
      if (!this.isConfigured) values.enabled = true

      this.saving = true
      const req = await apiUpdateOrganisationSso(
        this.organizationId,
        buildSsoPayload(values),
        {
          timeout: 3000,
          redirect: false,
          message: this.$t("organisation.sso.save_success"),
        },
      )
      if (req.status === "success") this.applyConfig(req.data)
      this.saving = false
    },
  },
  components: {
    FormInput,
    FormCheckbox,
    DisclosureBlock,
    SettingsPage,
    SettingsSection,
    UpdateOrganizationSsoDeletion,
  },
}
</script>
