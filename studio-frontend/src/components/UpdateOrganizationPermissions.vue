<template>
  <SettingsSection
    :tag="sectionTag"
    :title="$t('organisation.organization_permissions.title')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateOrganization"
    @reset="resetFields">
    <div class="flex col gap-small">
      <FormCheckbox
        :field="fieldUploadPermission"
        v-model="fieldUploadPermission.value" />

      <FormCheckbox
        :field="fieldSummaryPermission"
        v-model="fieldSummaryPermission.value" />

      <FormCheckbox
        :field="fieldMicrophonePermission"
        v-model="fieldMicrophonePermission.value" />

      <FormCheckbox
        :field="fieldBotPermission"
        v-model="fieldBotPermission.value" />

      <FormCheckbox
        :field="fieldSessionPermission"
        v-model="fieldSessionPermission.value" />

      <FormCheckbox
        v-if="speakerIdentificationEnabled"
        :field="fieldSpeakerIdentificationPermission"
        v-model="fieldSpeakerIdentificationPermission.value" />
    </div>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

import { organizationPermissionsMixin } from "@/mixins/organizationPermissions"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { platformRoleMixin } from "@/mixins/platformRole.js"

import EMPTY_FIELD from "@/const/emptyField"

import { apiAdminUpdateOrganisation } from "@/api/studio-api/organisation.js"

import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  mixins: [organizationPermissionsMixin, orgaRoleMixin, platformRoleMixin],
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      // Field name -> key of savedValues and of computePermissionsNumber
      fields: {
        fieldUploadPermission: "upload",
        fieldSummaryPermission: "summary",
        fieldMicrophonePermission: "microphone",
        fieldBotPermission: "bot",
        fieldSessionPermission: "session",
        fieldSpeakerIdentificationPermission: "speakerIdentification",
      },
      saving: false,
      fieldUploadPermission: {
        ...EMPTY_FIELD,
        label: this.$t(
          "organisation.organization_permissions.upload_permission",
        ),
      },
      fieldSummaryPermission: {
        ...EMPTY_FIELD,
        label: this.$t(
          "organisation.organization_permissions.summary_permission",
        ),
      },
      fieldMicrophonePermission: {
        ...EMPTY_FIELD,
        label: this.$t(
          "organisation.organization_permissions.microphone_permission",
        ),
      },
      fieldBotPermission: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.organization_permissions.bot_permission"),
      },
      fieldSessionPermission: {
        ...EMPTY_FIELD,
        label: this.$t(
          "organisation.organization_permissions.session_permission",
        ),
      },
      fieldSpeakerIdentificationPermission: {
        ...EMPTY_FIELD,
        label: this.$t(
          "organisation.organization_permissions.speaker_identification_permission",
        ),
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
    speakerIdentificationEnabled() {
      return this.$store.getters["apiStatus/hasSpeakerIdentification"]
    },
    // Without the right to save, a plain section without Save and Cancel
    sectionTag() {
      if (this.isAdmin || this.isAtLeastSystemAdministrator) return "form"
      return "section"
    },
    // Permissions of the organization as saved, that the boxes start from
    savedValues() {
      const permissions = this.currentOrganization.permissions
      return {
        upload: this.hasUploadPermission(permissions),
        summary: this.hasSummaryPermission(permissions),
        microphone: this.hasMicrophonePermission(permissions),
        bot: this.hasBotPermission(permissions),
        session: this.hasSessionPermission(permissions),
        speakerIdentification:
          this.hasSpeakerIdentificationPermission(permissions),
      }
    },
    // The speaker identification box counts even when hidden: its value is
    // sent with the others
    isDirty() {
      return Object.entries(this.fields).some(
        ([name, key]) => this[name].value !== this.savedValues[key],
      )
    },
  },
  watch: {
    // Once saved, or changed from elsewhere. The organization is also
    // refreshed by the other sections: watching the permissions number only
    // resets the boxes being checked when the permissions did change.
    "currentOrganization.permissions"() {
      this.resetFields()
    },
  },
  methods: {
    resetFields() {
      for (const [name, key] of Object.entries(this.fields)) {
        this[name].value = this.savedValues[key]
      }
    },
    computeFieldValues() {
      const values = {}
      for (const [name, key] of Object.entries(this.fields)) {
        values[key] = this[name].value
      }
      return values
    },
    async updateOrganization() {
      const payload = {
        permissions: this.computePermissionsNumber(this.computeFieldValues()),
      }

      this.saving = true
      const req = await apiAdminUpdateOrganisation(
        this.currentOrganization._id,
        payload,
        { timeout: 3000, redirect: false },
      )
      this.saving = false

      if (req.status === "success") this.dispatchOrganization()
    },
    // The saved permissions come back through the refreshed organization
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
  components: { FormCheckbox, SettingsSection },
}
</script>
