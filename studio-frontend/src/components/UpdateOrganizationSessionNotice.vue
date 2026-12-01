<template>
  <!-- Not a form while the stored text is not loaded: saving an empty field
       would erase it. -->
  <SettingsSection
    :tag="isEditable ? 'form' : 'section'"
    :title="$t('organisation.session_notice.title')"
    :subtitle="$t('organisation.session_notice.description')"
    :dirty="isDirty"
    :saving="saving"
    @submit="saveSessionNotice"
    @reset="resetField">
    <Loading v-if="loading" block />
    <p v-else-if="loadFailed">
      {{ $t("organisation.session_notice.load_error") }}
    </p>
    <FormInput v-else :field="content" v-model="content.value" textarea />
  </SettingsSection>
</template>

<script>
import EMPTY_FIELD from "@/const/emptyField"
import { bus } from "@/tools/eventBus.js"

import {
  apiGetOrganisationSessionNotice,
  apiUpdateOrganisationSessionNotice,
} from "@/api/studio-api/organisation.js"

import FormInput from "@/components/molecules/FormInput.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"
// Loading is registered globally by the atoms plugin (components/atoms/index.js).

export default {
  props: {
    currentOrganization: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      loading: true,
      loadFailed: false,
      saving: false,
      // Text as stored, that the field starts from
      savedContent: "",
      content: {
        ...EMPTY_FIELD,
        label: this.$t("organisation.session_notice.content_label"),
      },
    }
  },
  computed: {
    organizationId() {
      return this.currentOrganization._id
    },
    isEditable() {
      return !this.loading && !this.loadFailed
    },
    isDirty() {
      return this.content.value !== this.savedContent
    },
  },
  async mounted() {
    await this.fetchSessionNotice()
  },
  methods: {
    async fetchSessionNotice() {
      const req = await apiGetOrganisationSessionNotice(this.organizationId)
      if (req.status === "success") {
        this.savedContent = req.data.content ?? ""
        this.resetField()
      } else {
        this.loadFailed = true
        bus.$emit("app_notif", {
          status: "error",
          message: this.$t("organisation.session_notice.load_error"),
          timeout: null,
          redirect: false,
        })
      }
      this.loading = false
    },
    resetField() {
      this.content.value = this.savedContent
    },
    async saveSessionNotice() {
      this.saving = true
      const req = await apiUpdateOrganisationSessionNotice(
        this.organizationId,
        this.content.value,
        {
          timeout: 3000,
          redirect: false,
          message: this.$t("organisation.session_notice.save_success"),
        },
      )
      if (req.status === "success") {
        this.savedContent = req.data.content ?? ""
        this.resetField()
      }
      this.saving = false
    },
  },
  components: { FormInput, SettingsSection },
}
</script>
