<template>
  <SettingsSection
    :tag="sectionTag"
    :title="$t('organisation.general.title')"
    :subtitle="$t('organisation.general.subtitle')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateOrganization"
    @reset="resetFields">
    <!--Organization Name, fixed for the user's own personal space -->
    <FormInput
      class="organization-settings__field"
      :disabled="isOwnPersonalOrganization || !canEdit"
      :field="orgaName"
      :hint="nameHint"
      v-model="orgaName.value" />
    <!-- Description hidden: of no use for now -->
    <!-- <FormInput
      class="organization-settings__field"
      :disabled="!canEdit"
      :field="orgaDescription"
      v-model="orgaDescription.value" /> -->
  </SettingsSection>
</template>
<script>
import { mapGetters } from "vuex"
import { bus } from "@/main.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

import { formsMixin } from "@/mixins/forms.js"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { platformRoleMixin } from "@/mixins/platformRole.js"

import EMPTY_FIELD from "@/const/emptyField"

import { testName } from "@/tools/fields/testName"
import { testContent } from "@/tools/fields/testContent"
import { isOwnPersonalOrganization } from "@/tools/user/isOwnPersonalOrganization"

import { apiUpdateOrganisation } from "@/api/studio-api/organisation.js"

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
      fields: ["orgaName", "orgaDescription"],
      saving: false,
      orgaName: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.name_label"),
        testField: testName,
      },
      orgaDescription: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.description_optional_label"),
        testField: testContent,
      },
    }
  },
  created() {
    this.resetFields()
  },
  computed: {
    // The organization of the prop, for orgaRoleMixin: the settings modal's,
    // or one inspected in the backoffice, never the route's or the default
    organizationId() {
      return this.currentOrganization._id
    },
    ...mapGetters("user", { userId: "getUserId" }),
    isOwnPersonalOrganization() {
      return isOwnPersonalOrganization(this.currentOrganization, this.userId)
    },
    nameHint() {
      if (!this.isOwnPersonalOrganization) return null
      return this.$t("organisation.personal_space_name_hint")
    },
    canEdit() {
      return (
        this.isAdmin || (this.isSystemAdministrator && this.isBackofficePage)
      )
    },
    // Without a field to change, a plain section without Save and Cancel.
    // The name is the only field shown while the description is hidden.
    sectionTag() {
      if (this.canEdit && !this.isOwnPersonalOrganization) return "form"
      return "section"
    },
    // Values of the organization as saved, that the fields start from
    savedValues() {
      let name = this.currentOrganization.name
      if (this.isOwnPersonalOrganization) {
        name = this.$t("organisation.personal_space_name", { name })
      }
      return {
        name,
        description: this.currentOrganization.description ?? "",
      }
    },
    isDirty() {
      return (
        this.orgaName.value !== this.savedValues.name ||
        this.orgaDescription.value !== this.savedValues.description
      )
    },
  },
  watch: {
    // Once saved, or changed from elsewhere. The organization is also
    // refreshed by the other sections: the fields being typed are only reset
    // when these values did change.
    savedValues(values, previous) {
      if (
        values.name === previous.name &&
        values.description === previous.description
      )
        return
      this.resetFields()
    },
  },
  methods: {
    resetFields() {
      this.orgaName.value = this.savedValues.name
      this.orgaDescription.value = this.savedValues.description
      for (const field of this.fields) this[field].error = null
    },
    async updateOrganization() {
      if (!this.testFields()) return

      let payload = { description: this.orgaDescription.value }
      if (!this.isOwnPersonalOrganization) {
        payload.name = this.orgaName.value.trim()
      }

      this.saving = true
      const req = await apiUpdateOrganisation(
        this.currentOrganization._id,
        payload,
        { timeout: 3000, redirect: false },
      )
      this.saving = false
      if (req.status === "success") this.dispatchOrganization()
    },
    dispatchOrganization() {
      bus.$emit("user_orga_update")
      // Its module, when it has one (one inspected in the backoffice may
      // not): the app reads the saved values from there
      const organizationStore = createOrganizationStoreAccessor(
        this.$store,
        this.currentOrganization._id,
      )
      if (organizationStore.isRegistered())
        organizationStore.dispatch("refresh")
    },
  },
  components: { FormInput, SettingsSection },
}
</script>

<style lang="scss" scoped>
// .organization-settings__field {
//   max-width: 30rem;
// }
</style>
