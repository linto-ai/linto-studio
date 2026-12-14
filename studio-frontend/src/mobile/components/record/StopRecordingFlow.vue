<template>
  <div>
    <StopRecordingSheet
      :value="Boolean(recording)"
      :default-name="recording ? recording.name : ''"
      :summary="summary"
      :online="online"
      :open-audio="openAudio"
      :quiet="quiet"
      :organization="organization"
      :changeable="organizations.length > 1"
      :members-right="membersRight"
      :can-send="canSend"
      @update:members-right="membersRight = $event"
      @change-organization="showOrganizationPicker"
      @send="send"
      @keep="keep"
      @discard="discard" />
    <UploadableOrganizationPicker
      v-model="organizationPickerOpen"
      :current-id="recordingOrganizationId"
      @choose="changeOrganization" />
  </div>
</template>

<script>
import StopRecordingSheet from "@/mobile/components/record/StopRecordingSheet.vue"
import UploadableOrganizationPicker from "@/mobile/components/record/send/UploadableOrganizationPicker.vue"
import { readTranscriptionPreferences } from "@/api/localStorage/transcriptionPreferences.js"
import { formatDurationShort } from "@/mobile/tools/formatDurationShort.js"
import { formatFileSize } from "@/mobile/tools/formatFileSize.js"
import { isRecordingQuiet } from "@/mobile/tools/isRecordingQuiet.js"
import { sumGapDurations } from "@/mobile/tools/sumGapDurations.js"
import { listSendOrganizations } from "@/mobile/tools/listSendOrganizations.js"
import { pickDefaultSendOrganization } from "@/mobile/tools/pickDefaultSendOrganization.js"
import { DEFAULT_MEMBERS_RIGHT } from "@/mobile/const/defaultMembersRight.js"

// The stop sheet of a recording that just stopped, kept on the phone. The
// user names it and picks where it goes (the organization open on the
// home screen by default, and the right its members get); "Send" leads to
// the transcription options (record-send page), which sends it. Dismissing
// the sheet keeps it on the phone, unsent; deleting removes it. v-model:
// the id of the stopped recording, null once the sheet is done with.
export default {
  name: "StopRecordingFlow",
  components: { StopRecordingSheet, UploadableOrganizationPicker },
  props: {
    value: { type: String, default: null },
  },
  data() {
    return {
      recordingOrganizationId: null,
      membersRight: DEFAULT_MEMBERS_RIGHT,
      organizationPickerOpen: false,
    }
  },
  computed: {
    recording() {
      return this.value
        ? this.$store.getters["mobileRecordings/byId"](this.value)
        : null
    },
    online() {
      return this.$store.state.mobileNetwork.online
    },
    quiet() {
      return isRecordingQuiet(this.recording?.audio ?? null)
    },
    summary() {
      switch (true) {
        case !this.recording:
          return ""
        default:
          return this.describeAudio(this.recording.audio)
      }
    },
    organizations() {
      return listSendOrganizations(
        this.$store.getters["organizations/getOrganizationsWithUserContext"],
      )
    },
    organization() {
      return (
        this.organizations.find(
          ({ id }) => id === this.recordingOrganizationId,
        ) ?? null
      )
    },
    // Offline, it can only be kept.
    canSend() {
      return this.online && Boolean(this.organization)
    },
  },
  watch: {
    // Each stopped recording starts from the organization open on the
    // home screen.
    value: {
      immediate: true,
      handler(id) {
        if (id) this.chooseOrganization(this.defaultRecordingOrganizationId())
      },
    },
  },
  methods: {
    defaultRecordingOrganizationId() {
      return pickDefaultSendOrganization(
        this.organizations,
        this.$store.getters["organizations/activeOrganizationId"],
      )
    },
    showOrganizationPicker() {
      this.organizationPickerOpen = true
    },
    // From the picker: an unchanged choice keeps the right the user set.
    changeOrganization(organizationId) {
      if (organizationId === this.recordingOrganizationId) return
      this.chooseOrganization(organizationId)
    },
    // The right starts from what was last chosen for that organization.
    chooseOrganization(organizationId) {
      this.recordingOrganizationId = organizationId
      this.membersRight =
        readTranscriptionPreferences(organizationId)?.membersRight ??
        DEFAULT_MEMBERS_RIGHT
    },
    async send({ name }) {
      const id = this.value
      await this.saveName(name)
      this.$emit("input", null)
      this.$router
        .push({
          name: "record-send",
          params: { recordingId: id },
          query: {
            organization: this.recordingOrganizationId,
            right: String(this.membersRight),
          },
        })
        .catch(() => {})
    },
    async discard() {
      await this.$store.dispatch("mobileRecordings/remove", this.value)
      this.$emit("input", null)
    },
    // Not sent: stays on the phone, with the name typed.
    async keep({ name }) {
      await this.saveName(name)
      this.$emit("input", null)
    },
    async saveName(name) {
      if (!this.recording || !name || name === this.recording.name) return
      await this.$store.dispatch("mobileRecordings/rename", {
        id: this.recording.id,
        name,
      })
    },
    openAudio() {
      return this.$store.dispatch("mobileRecordings/openAudio", this.value)
    },
    describeAudio({ durationMs, sizeBytes, gaps }) {
      const summary = this.$t("mobile.record.stopped_summary", {
        duration: formatDurationShort(durationMs),
        size: formatFileSize(sizeBytes),
      })
      const gapsSummary = this.$tc("mobile.record.gaps_summary", gaps.length, {
        count: gaps.length,
        duration: formatDurationShort(sumGapDurations(gaps)),
      })
      return gaps.length === 0 ? summary : `${summary} · ${gapsSummary}`
    },
  },
}
</script>
