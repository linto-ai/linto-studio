<template>
  <SettingsSection
    tag="form"
    :title="$t('organisation.matching_users.title')"
    :dirty="isDirty"
    :saving="saving || applying"
    @submit="updateOrganization"
    @reset="resetFields">
    <FormInput :field="matchingMail" v-model="matchingMail.value" />

    <template #footer>
      <Button
        @click="applyMatch"
        type="button"
        variant="secondary"
        size="md"
        icon="plus"
        :loading="applying"
        :disabled="saving"
        :label="$t('organisation.matching_users.apply_button')" />
    </template>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"

import { formsMixin } from "@/mixins/forms.js"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { platformRoleMixin } from "@/mixins/platformRole.js"

import { testMatchingEmail } from "@/tools/fields/testMatchingEmail"
import EMPTY_FIELD from "@/const/emptyField"
import {
  apiAdminUpdateOrganisation,
  apiInviteUsersMachingEmail,
} from "@/api/studio-api/organisation.js"

import FormInput from "@/components/molecules/FormInput.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  mixins: [formsMixin, orgaRoleMixin, platformRoleMixin],
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      fields: ["matchingMail"],
      saving: false,
      applying: false,
      matchingMail: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.matching_users.matching_mail.label"),
        testField: testMatchingEmail,
      },
    }
  },
  created() {
    this.resetFields()
  },
  computed: {
    // Value of the organization as saved, that the field starts from
    savedMatchingMail() {
      return this.currentOrganization.matchingMail ?? ""
    },
    isDirty() {
      return this.matchingMail.value !== this.savedMatchingMail
    },
  },
  watch: {
    // Once saved, or changed from elsewhere. The organization is also
    // refreshed by the other sections: the field being typed is only reset
    // when its saved value did change (a computed only triggers then).
    savedMatchingMail() {
      this.resetFields()
    },
  },
  methods: {
    resetFields() {
      this.matchingMail.value = this.savedMatchingMail
      this.matchingMail.error = null
    },
    async updateOrganization() {
      this.saving = true
      const success = await this.updateOrganizationRequest()
      this.saving = false
      if (success) this.dispatchOrganization()
    },
    async updateOrganizationRequest() {
      if (!this.testFields()) return false

      const payload = {
        matchingMail: this.matchingMail.value.trim(),
      }
      const req = await apiAdminUpdateOrganisation(
        this.currentOrganization._id,
        payload,
        {
          timeout: 3000,
          redirect: false,
        },
      )
      return req.status === "success"
    },
    async applyMatch() {
      if (this.matchingMail.value.trim().length === 0) {
        this.matchingMail.valid = false
        this.matchingMail.error = this.$t(
          "organisation.matching_users.matching_mail.required_error",
        )
        return
      }

      this.applying = true
      if (await this.updateOrganizationRequest()) {
        await apiInviteUsersMachingEmail(this.currentOrganization._id, {
          timeout: 3000,
          redirect: false,
        })
        // The criteria are saved even when the invitation fails: refresh so
        // that the form is no longer seen as modified
        this.dispatchOrganization()
      }
      this.applying = false
    },
    dispatchOrganization() {
      bus.$emit("user_orga_update")
    },
  },
  components: {
    FormInput,
    SettingsSection,
  },
}
</script>
