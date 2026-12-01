<template>
  <SettingsSection
    tag="form"
    :title="$t('organisation.organization_security_level.title')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateSecurityLevel"
    @reset="resetField">
    <div class="form-field flex col">
      <label class="form-label" :for="selectId">
        {{ securityLevel.label }}
      </label>
      <select :id="selectId" v-model.number="securityLevel.value">
        <option
          v-for="level in securityLevels"
          :key="level.value"
          :value="level.value">
          {{ level.txt }}
        </option>
      </select>
    </div>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"

import EMPTY_FIELD from "@/const/emptyField"
import { DEFAULT_SECURITY_LEVEL } from "@/const/securityLevels"
import SECURITY_LEVELS_LIST from "@/const/securityLevelsList"

import { apiAdminUpdateOrganisation } from "@/api/studio-api/organisation.js"

import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      saving: false,
      securityLevel: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.organization_security_level.label"),
      },
    }
  },
  created() {
    this.resetField()
  },
  computed: {
    selectId() {
      return `organization-security-level-${this._uid}`
    },
    securityLevels() {
      return SECURITY_LEVELS_LIST((key) => this.$i18n.t(key))
    },
    // Level of the organization as saved, that the select starts from
    savedSecurityLevel() {
      return this.currentOrganization.securityLevel ?? DEFAULT_SECURITY_LEVEL
    },
    isDirty() {
      return this.securityLevel.value !== this.savedSecurityLevel
    },
  },
  watch: {
    // Once saved, or changed from elsewhere. The organization is also
    // refreshed by the other sections: a primitive only triggers this watcher
    // when the level did change, so a pending choice is kept.
    savedSecurityLevel() {
      this.resetField()
    },
  },
  methods: {
    resetField() {
      this.securityLevel.value = this.savedSecurityLevel
      this.securityLevel.error = null
    },
    async updateSecurityLevel() {
      this.saving = true
      const req = await apiAdminUpdateOrganisation(
        this.currentOrganization._id,
        { securityLevel: this.securityLevel.value },
        { timeout: 3000, redirect: false },
      )
      this.saving = false
      // The parent fetches the organization again, which updates the saved level
      // sendRequest returns nothing for a cancelled request
      if (req?.status === "success") bus.$emit("user_orga_update")
    },
  },
  components: { SettingsSection },
}
</script>
