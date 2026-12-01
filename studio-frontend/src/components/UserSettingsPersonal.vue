<template>
  <SettingsSection
    tag="form"
    :title="$t('user_settings.personal_information')"
    :dirty="isDirty"
    :saving="saving"
    @submit="update"
    @reset="resetFields">
    <FormInput :field="firstName" v-model="firstName.value" />
    <FormInput :field="lastName" v-model="lastName.value" />
    <FormInput :field="email" v-model="email.value" :disabled="fromSso">
      <template v-if="userInfo.emailIsVerified" #content-after-label>
        <span
          class="user-settings-personal__verified"
          role="img"
          :aria-label="$t('user_settings.email_verified')"
          :title="$t('user_settings.email_verified')">
          <PhIcon
            name="seal-check"
            weight="fill"
            color="var(--success-color)" />
        </span>
      </template>
    </FormInput>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { mapActions } from "vuex"

import { formsMixin } from "@/mixins/forms.js"

import EMPTY_FIELD from "@/const/emptyField"

import { apiAdminUpdateUser } from "@/api/studio-api/admin.js"

import { testName } from "@/tools/fields/testName"
import { testEmail } from "@/tools/fields/testEmail"

import FormInput from "@/components/molecules/FormInput.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  mixins: [formsMixin],
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
    isAdminPage: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      fields: ["firstName", "lastName", "email"],
      saving: false,
      // Values as saved, that the fields start from. Kept here: the admin
      // route does not refresh userInfo once saved.
      savedValues: this.computeSavedValues(),
      firstName: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.firstname_label"),
        testField: testName,
      },
      lastName: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.lastname_label"),
        testField: testName,
      },
      email: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.email_label"),
        testField: testEmail,
      },
    }
  },
  created() {
    this.resetFields()
  },
  computed: {
    fromSso() {
      return this.userInfo.fromSso
    },
    isDirty() {
      return (
        this.firstName.value !== this.savedValues.firstname ||
        this.lastName.value !== this.savedValues.lastname ||
        this.email.value !== this.savedValues.email
      )
    },
  },
  watch: {
    // Refreshed from elsewhere (the store, after saving on the user route).
    // The user is also refreshed by the other sections: the fields being
    // typed are only reset when these values did change.
    userInfo() {
      const values = this.computeSavedValues()
      if (
        values.firstname === this.savedValues.firstname &&
        values.lastname === this.savedValues.lastname &&
        values.email === this.savedValues.email
      )
        return
      this.savedValues = values
      this.resetFields()
    },
  },
  methods: {
    ...mapActions("user", ["updateUser"]),
    computeSavedValues() {
      return {
        firstname: this.userInfo.firstname ?? "",
        lastname: this.userInfo.lastname ?? "",
        email: this.userInfo.email ?? "",
      }
    },
    resetFields() {
      this.firstName.value = this.savedValues.firstname
      this.lastName.value = this.savedValues.lastname
      this.email.value = this.savedValues.email
      for (const field of this.fields) this[field].error = null
    },
    async update() {
      if (!this.testFields()) return

      const payload = {
        firstname: this.firstName.value,
        lastname: this.lastName.value,
      }
      if (!this.fromSso) payload.email = this.email.value

      this.saving = true
      const req = this.isAdminPage
        ? await apiAdminUpdateUser(this.userInfo._id, payload)
        : await this.updateUser(payload)
      this.saving = false

      if (req.status === "success") {
        this.savedValues = { ...this.savedValues, ...payload }
        bus.$emit("app_notif", {
          status: "success",
          message: this.$t("user_settings.notif_success"),
        })
      } else {
        bus.$emit("app_notif", {
          status: "error",
          message: this.$t("user_settings.notif_error"),
        })
      }
    },
  },
  components: { FormInput, SettingsSection },
}
</script>

<style lang="scss" scoped>
.user-settings-personal__verified {
  display: inline-flex;
}
</style>
