<template>
  <SettingsSection
    tag="form"
    :title="$t('user_settings.notifications.title')"
    :dirty="isDirty"
    :saving="saving"
    @submit="updateNotifications"
    @reset="resetFields">
    <div class="user-settings-notifications__groups flex col">
      <fieldset class="user-settings-notifications__group flex col gap-small">
        <legend class="user-settings-notifications__legend h3">
          {{ $t("user_settings.notifications.conversations.title") }}
        </legend>
        <FormCheckbox
          :field="fieldConvShareAdd"
          v-model="fieldConvShareAdd.value" />
        <FormCheckbox
          :field="fieldConvShareDel"
          v-model="fieldConvShareDel.value" />
        <FormCheckbox
          :field="fieldConvShareUpdate"
          v-model="fieldConvShareUpdate.value" />
      </fieldset>

      <fieldset class="user-settings-notifications__group flex col gap-small">
        <legend class="user-settings-notifications__legend h3">
          {{ $t("user_settings.notifications.organizations.title") }}
        </legend>
        <FormCheckbox :field="fieldOrgaAdd" v-model="fieldOrgaAdd.value" />
        <FormCheckbox :field="fieldOrgaDel" v-model="fieldOrgaDel.value" />
        <FormCheckbox
          :field="fieldOrgaUpdate"
          v-model="fieldOrgaUpdate.value" />
      </fieldset>
    </div>
  </SettingsSection>
</template>
<script>
import { mapActions } from "vuex"
import { bus } from "@/main.js"

import EMPTY_FIELD from "@/const/emptyField"

import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

export default {
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      fields: [
        "fieldConvShareAdd",
        "fieldConvShareDel",
        "fieldConvShareUpdate",
        "fieldOrgaAdd",
        "fieldOrgaDel",
        "fieldOrgaUpdate",
      ],
      saving: false,
      // Values as saved, that the checkboxes start from
      savedValues: this.computeSavedValues(),
      fieldConvShareAdd: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.notifications.conversations.add_label"),
      },
      fieldConvShareDel: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.notifications.conversations.del_label"),
      },
      fieldConvShareUpdate: {
        ...EMPTY_FIELD,
        label: this.$t(
          "user_settings.notifications.conversations.update_label",
        ),
      },
      fieldOrgaAdd: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.notifications.organizations.add_label"),
      },
      fieldOrgaDel: {
        ...EMPTY_FIELD,
        label: this.$t("user_settings.notifications.organizations.del_label"),
      },
      fieldOrgaUpdate: {
        ...EMPTY_FIELD,
        label: this.$t(
          "user_settings.notifications.organizations.update_label",
        ),
      },
    }
  },
  created() {
    this.resetFields()
  },
  computed: {
    isDirty() {
      return this.fields.some(
        (name) => this[name].value !== this.savedValues[name],
      )
    },
  },
  watch: {
    // Refreshed once saved, and by the other settings: the boxes being
    // changed are only reset when these values did change.
    userInfo() {
      const values = this.computeSavedValues()
      if (this.fields.every((name) => values[name] === this.savedValues[name]))
        return
      this.savedValues = values
      this.resetFields()
    },
  },
  methods: {
    ...mapActions("user", ["updateUser"]),
    computeSavedValues() {
      const notifications = this.userInfo?.emailNotifications
      return {
        fieldConvShareAdd: notifications?.conversations?.share?.add ?? false,
        fieldConvShareDel: notifications?.conversations?.share?.delete ?? false,
        fieldConvShareUpdate:
          notifications?.conversations?.share?.update ?? false,
        fieldOrgaAdd: notifications?.organizations?.add ?? false,
        fieldOrgaDel: notifications?.organizations?.delete ?? false,
        fieldOrgaUpdate: notifications?.organizations?.update ?? false,
      }
    },
    resetFields() {
      for (const name of this.fields) {
        this[name].value = this.savedValues[name]
      }
    },
    async updateNotifications() {
      const payload = {
        emailNotifications: {
          conversations: {
            share: {
              add: this.fieldConvShareAdd.value,
              delete: this.fieldConvShareDel.value,
              update: this.fieldConvShareUpdate.value,
            },
          },
          organizations: {
            add: this.fieldOrgaAdd.value,
            delete: this.fieldOrgaDel.value,
            update: this.fieldOrgaUpdate.value,
          },
        },
      }

      this.saving = true
      const req = await this.updateUser(payload)
      this.saving = false

      if (req.status === "success") {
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
  components: { FormCheckbox, SettingsSection },
}
</script>

<style lang="scss" scoped>
// Groups stand as far apart as the blocks of a section
.user-settings-notifications__groups {
  gap: calc(var(--medium-gap) * 1.5);
}

.user-settings-notifications__group {
  margin: 0;
  padding: 0;
  border: 0;
}

.user-settings-notifications__legend {
  margin-bottom: var(--small-gap);
}
</style>
