<template>
  <div>
    <LibraryList
      :recordings="recordings"
      :local-bytes="localBytes"
      :online="online"
      :organization-names="organizationNames"
      :credit-by-organization="creditByOrganization"
      @open="openRecording" />
    <RecordingSheet
      :value="sheetOpen && Boolean(selected)"
      :recording="selected"
      :organization-name="selectedOrganizationName"
      :online="online"
      :credit-minutes="selectedCredit.minutes"
      :open-audio="openSelectedAudio"
      @input="sheetOpen = $event"
      @send="openSendPage"
      @retry="retry"
      @rename="rename"
      @share-audio="shareAudio"
      @share-document="shareDocument"
      @remove="remove" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import LibraryList from "@/mobile/components/record/LibraryList.vue"
import RecordingSheet from "@/mobile/components/record/RecordingSheet.vue"
import { fetchDocumentFile } from "@/mobile/services/library/fetchDocumentFile.js"
import { shareFile } from "@/api/device/shareFile.js"
import { loadTranscriptionCredit } from "@/mobile/services/billing/loadTranscriptionCredit.js"

const NO_CREDIT = Object.freeze({ minutes: null, resetAt: null })

// The phone's recordings on the Record page (mobileRecordings): the list,
// and the sheet of one entry to send it (again), rename it, share its
// audio or a document generated from it, or delete it. Each recording
// sent shows its organization; one refused for a spent quota waits for that
// organization's minutes, read here.
export default {
  name: "RecordingLibrary",
  components: { LibraryList, RecordingSheet },
  data() {
    return {
      sheetOpen: false,
      selectedId: null,
      sharingDocument: false,
      // { minutes, resetAt } per organization id
      creditByOrganization: {},
    }
  },
  computed: {
    ...mapGetters("mobileRecordings", {
      recordings: "library",
      localBytes: "localBytes",
    }),
    online() {
      return this.$store.state.mobileNetwork.online
    },
    selected() {
      return (
        this.$store.getters["mobileRecordings/byId"](this.selectedId) ?? null
      )
    },
    organizationNames() {
      return Object.fromEntries(
        this.$store.getters[
          "organizations/getOrganizationsWithUserContext"
        ].map((organization) => [organization._id, organization.displayName]),
      )
    },
    selectedOrganizationName() {
      const id = this.selected?.conversation.organizationId
      return id
        ? (this.organizationNames[id] ??
            this.$t("mobile.queue.unknown_organization"))
        : ""
    },
    selectedCredit() {
      const id = this.selected?.conversation.organizationId
      return this.creditByOrganization[id] ?? NO_CREDIT
    },
    // The organizations a recording waits minutes from, as one key.
    waitingOrganizationsKey() {
      const ids = this.recordings
        .filter(({ conversation }) => conversation.sendError?.code === "quota")
        .map(({ conversation }) => conversation.organizationId)
      return [...new Set(ids)].sort().join(",")
    },
  },
  watch: {
    waitingOrganizationsKey: { immediate: true, handler: "loadCredits" },
    online(online) {
      if (online) this.loadCredits()
    },
  },
  methods: {
    // A reading overtaken by a newer list of organizations is dropped.
    async loadCredits() {
      const key = this.waitingOrganizationsKey
      const ids = key.split(",").filter(Boolean)
      const credits = await Promise.all(
        ids.map((id) => loadTranscriptionCredit(this.$store, id)),
      )
      if (key !== this.waitingOrganizationsKey) return
      this.creditByOrganization = Object.fromEntries(
        ids.map((id, index) => [id, credits[index] ?? NO_CREDIT]),
      )
    },
    openRecording(recording) {
      this.selectedId = recording.id
      this.sheetOpen = true
    },
    openSelectedAudio() {
      return this.$store.dispatch("mobileRecordings/openAudio", this.selectedId)
    },
    // The send page; a recording sent already starts from the organization
    // it went to, one never sent from the default one.
    openSendPage({ id, conversation: { organizationId } }) {
      this.sheetOpen = false
      this.$router
        .push({
          name: "record-send",
          params: { recordingId: id },
          query: organizationId ? { organization: organizationId } : {},
        })
        .catch(() => {})
    },
    retry(recording) {
      this.$store.dispatch("mobileRecordings/retry", recording.id)
    },
    rename({ recording, name }) {
      this.$store.dispatch("mobileRecordings/rename", {
        id: recording.id,
        name,
      })
    },
    async remove(recording) {
      this.sheetOpen = false
      await this.$store.dispatch("mobileRecordings/remove", recording.id)
    },
    async shareAudio(recording) {
      const file = await this.$store.dispatch(
        "mobileRecordings/readAudioFile",
        recording.id,
      )
      const outcome = file ? await shareFile(file, recording.name) : "failed"
      if (outcome === "failed") {
        this.$store.dispatch(
          "system/showError",
          this.$t("mobile.library.share_audio_failed"),
        )
      }
    },
    // The generated document as a PDF through the phone's share sheet (or
    // a download). One at a time.
    async shareDocument({ conversation, document }) {
      if (this.sharingDocument) return
      this.sharingDocument = true
      this.$store.dispatch(
        "system/showInfo",
        this.$t("mobile.media.export_preparing"),
      )
      const file = await fetchDocumentFile(conversation, document)
      const outcome = file ? await shareFile(file, file.name) : "failed"
      this.sharingDocument = false
      if (outcome === "failed") {
        this.$store.dispatch(
          "system/showError",
          this.$t("mobile.media.export_failed"),
        )
      }
    },
  },
}
</script>
