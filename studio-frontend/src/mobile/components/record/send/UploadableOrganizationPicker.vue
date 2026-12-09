<template>
  <OrganizationPickerSheet
    :value="value"
    :organizations="organizations"
    :minutes-by-organization="minutesByOrganization"
    :current-id="currentId"
    @input="$emit('input', $event)"
    @choose="$emit('choose', $event)" />
</template>

<script>
import OrganizationPickerSheet from "@/mobile/components/record/send/OrganizationPickerSheet.vue"
import { listSendOrganizations } from "@/mobile/tools/listSendOrganizations.js"
import { loadTranscriptionCredit } from "@/mobile/services/billing/loadTranscriptionCredit.js"

// The organization choice of the send screens, fed from the store: the
// organizations the user can send to, and the minutes each has left, read
// each time the sheet opens. v-model: open; "choose": the organization id.
export default {
  name: "UploadableOrganizationPicker",
  components: { OrganizationPickerSheet },
  props: {
    value: { type: Boolean, default: false },
    currentId: { type: String, default: null },
  },
  data() {
    return { minutesByOrganization: {} }
  },
  computed: {
    organizations() {
      return listSendOrganizations(
        this.$store.getters["organizations/getOrganizationsWithUserContext"],
      )
    },
  },
  watch: {
    value(open) {
      if (open) this.loadMinutes()
    },
  },
  methods: {
    async loadMinutes() {
      const credits = await Promise.all(
        this.organizations.map((organization) =>
          loadTranscriptionCredit(this.$store, organization.id),
        ),
      )
      this.minutesByOrganization = Object.fromEntries(
        this.organizations
          .map((organization, index) => [
            organization.id,
            credits[index]?.minutes,
          ])
          .filter(([, minutes]) => minutes != null),
      )
    },
  },
}
</script>
