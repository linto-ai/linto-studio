<template>
  <SettingsSection
    tag="form"
    :title="$t('organisation.media_retention.title')"
    :subtitle="$t('organisation.media_retention.subtitle')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateRetention"
    @reset="resetField">
    <FormCheckbox
      :field="enabledField"
      switchDisplay
      @input="switchRetention" />
    <template v-if="retention.value">
      <DurationInput
        :field="retention"
        :steps="retentionSteps"
        v-model="retention.value">
        <template v-if="mediaRetention" #hint>
          <MediaRetentionDeletionDate :retention="mediaRetention" />
        </template>
      </DurationInput>
    </template>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

import { formsMixin } from "@/mixins/forms.js"

import EMPTY_FIELD from "@/const/emptyField"
import { MEDIA_RETENTION_UNITS } from "@/const/mediaRetentionUnits.js"

import {
  testMediaRetentionValue,
  MEDIA_RETENTION_MAX_VALUE,
} from "@/tools/fields/testMediaRetentionValue"
import { durationToMediaRetention } from "@/tools/durationToMediaRetention"
import { mediaRetentionToDuration } from "@/tools/mediaRetentionToDuration"

import { apiUpdateOrganisation } from "@/api/studio-api/organisation.js"

import SettingsSection from "@/components/molecules/SettingsSection.vue"
import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import DurationInput from "@/components/molecules/DurationInput.vue"
import MediaRetentionDeletionDate from "@/components/MediaRetentionDeletionDate.vue"

// Proposed when the automatic deletion is switched on
const DEFAULT_DURATION = "30d"

export default {
  mixins: [formsMixin],
  props: {
    currentOrganization: { type: Object, required: true },
  },
  data() {
    return {
      fields: ["retention"],
      saving: false,
      // Duration ("30d"), empty while the automatic deletion is off
      retention: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.media_retention.duration_label"),
        customParams: { max: MEDIA_RETENTION_MAX_VALUE, step: 1 },
        testField: testMediaRetentionValue,
      },
      // Given back when the switch goes off then on again
      lastDuration:
        mediaRetentionToDuration(this.currentOrganization.mediaRetention) ||
        DEFAULT_DURATION,
      retentionSteps: Object.keys(MEDIA_RETENTION_UNITS),
    }
  },
  created() {
    this.resetField()
  },
  computed: {
    savedDuration() {
      return mediaRetentionToDuration(this.currentOrganization.mediaRetention)
    },
    isDirty() {
      return this.retention.value !== this.savedDuration
    },
    enabledField() {
      return {
        ...EMPTY_FIELD,
        value: !!this.retention.value,
        label: this.$t("organisation.media_retention.enabled_label"),
      }
    },
    mediaRetention() {
      return durationToMediaRetention(this.retention.value)
    },
  },
  watch: {
    // Once saved, or changed from elsewhere
    savedDuration() {
      this.resetField()
    },
  },
  methods: {
    resetField() {
      this.retention.value = this.savedDuration
      this.retention.error = null
    },
    // Does nothing when the duration already agrees with the switch
    switchRetention(enabled) {
      switch (true) {
        case enabled && !this.retention.value:
          this.retention.value = this.lastDuration
          return
        case !enabled && !!this.retention.value:
          this.lastDuration = this.retention.value
          this.retention.value = ""
          return
      }
    },
    async updateRetention() {
      if (!this.testFields()) return

      this.saving = true
      const req = await apiUpdateOrganisation(
        this.currentOrganization._id,
        { mediaRetention: this.mediaRetention },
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
  components: {
    SettingsSection,
    FormCheckbox,
    DurationInput,
    MediaRetentionDeletionDate,
  },
}
</script>
