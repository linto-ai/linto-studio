<template>
  <LoadingStep v-if="loading" @close="close" />

  <SourceStep
    v-else-if="view === 'source'"
    :draft="draft"
    :files="files"
    :fileDurations="fileDurations"
    :sources="sources"
    :minSecurityLevel="organizationSecurityLevel"
    :notice="sourceNotice"
    :refusal="saasRefusalToShow"
    :isQuickSessionRunning="Boolean(runningQuickSession)"
    :organizationId="organizationId"
    @change="updateDraft"
    @update-files="updateFiles"
    @next="view = 'summary'"
    @close="close" />

  <SummaryStep
    v-else-if="view === 'summary'"
    :draft="draft"
    :files="files"
    :fileDurations="fileDurations"
    :catalog="catalog"
    :hotwordDictionaries="hotwordDictionaries"
    :engines="engines"
    :notices="notices"
    :speakerOptions="speakerOptions"
    :liveEngines="liveEngines"
    :offlineEngines="offlineEngines"
    :sourceIcon="sourceIcon"
    :offlineEngineLabel="offlineEngineLabel"
    :isFolderPrivate="isFolderPrivate"
    :organizationId="organizationId"
    :sending="sending"
    :uploadProgress="uploadProgress"
    :error="error"
    @change="updateDraft"
    @change-languages="changeLanguages"
    @back="backToSource"
    @submit="submit"
    @close="close" />
</template>
<script>
import { mapGetters } from "vuex"
import { bus } from "@/tools/eventBus.js"

import { DEFAULT_SECURITY_LEVEL } from "@/const/securityLevels"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"
import { AUTO_LANGUAGE } from "@/const/transcriptionCreate.js"
import { livePackPurchaseMixin } from "@/mixins/livePackPurchase.js"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { organizationPermissionsMixin } from "@/mixins/organizationPermissions.js"
import { saasRefusalFormMixin } from "@/mixins/saasRefusalForm.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { loadCatalog } from "@/services/transcriptionCreate/loadCatalog.js"
import {
  startMicrophoneSession,
  startVisioSession,
} from "@/services/transcriptionCreate/startQuickSession.js"
import { uploadFiles } from "@/services/transcriptionCreate/uploadFiles.js"
import { isSaasRefusal } from "@/tools/billing/isSaasRefusal"
import { buildBotRequest } from "@/tools/transcriptionCreate/buildBotRequest.js"
import { buildConversationRequest } from "@/tools/transcriptionCreate/buildConversationRequest.js"
import { buildQuickSessionRequest } from "@/tools/transcriptionCreate/buildQuickSessionRequest.js"
import { readMediaDuration } from "@/tools/audio/readMediaDuration.js"
import { computeCompatibleProfiles } from "@/tools/transcriptionCreate/computeCompatibleProfiles.js"
import { computeCompatibleServices } from "@/tools/transcriptionCreate/computeCompatibleServices.js"
import { computeDraftEngines } from "@/tools/transcriptionCreate/computeDraftEngines.js"
import { computeFilesMinutes } from "@/tools/transcriptionCreate/computeFilesMinutes.js"
import { computeLanguageSelection } from "@/tools/transcriptionCreate/computeLanguageSelection.js"
import { computeProfileLanguages } from "@/tools/transcriptionCreate/computeProfileLanguages.js"
import { computeServiceLanguages } from "@/tools/transcriptionCreate/computeServiceLanguages.js"
import { computeServiceName } from "@/tools/transcriptionCreate/computeServiceName.js"
import { computeSourceNotice } from "@/tools/transcriptionCreate/computeSourceNotice.js"
import { computeSpeakerOptions } from "@/tools/transcriptionCreate/computeSpeakerOptions.js"
import { computeTimingAvailability } from "@/tools/transcriptionCreate/computeTimingAvailability.js"
import { computeTranscriptionRefusal } from "@/tools/transcriptionCreate/computeTranscriptionRefusal.js"
import { createDraft } from "@/tools/transcriptionCreate/createDraft.js"
import { formatLanguageList } from "@/tools/transcriptionCreate/formatLanguageList.js"
import { mergeNotices } from "@/tools/transcriptionCreate/mergeNotices.js"
import { reconcileDraft } from "@/tools/transcriptionCreate/reconcileDraft.js"

import LoadingStep from "./LoadingStep.vue"
import SourceStep from "./SourceStep.vue"
import SummaryStep from "./SummaryStep.vue"

const SOURCE_ICONS = {
  file: "file-audio",
  microphone: "microphone",
  visio: "webcam",
  session: "plugs-connected",
}

// Owns the draft: every change goes through updateDraft, which reconciles it
// with what the organization offers. The screens only display it and emit.
export default {
  name: "TranscriptionCreateFlow",
  components: {
    LoadingStep,
    SourceStep,
    SummaryStep,
  },
  mixins: [
    livePackPurchaseMixin,
    orgaRoleMixin,
    organizationPermissionsMixin,
    saasRefusalFormMixin,
  ],
  data() {
    return {
      loading: true,
      // "source" | "summary"
      view: "source",
      draft: null,
      // See reconcileDraft: what the last change did to the user's choices
      notices: [],
      files: [],
      // Seconds by file id, null while unknown
      fileDurations: {},
      loadedProfiles: [],
      loadedServices: [],
      hasAnyProfile: false,
      sending: false,
      uploadProgress: null,
      error: null,
    }
  },
  computed: {
    ...mapGetters("quickSession", ["runningQuickSession"]),
    ...mapGetters("apiStatus", [
      "isSaas",
      "hasSession",
      "hasSpeakerIdentification",
    ]),
    // A global modal, opened from org-less pages too: it creates in the
    // organization the user works in (`org` comes from organizationStoreMixin,
    // through the billing mixins)
    organizationId() {
      return this.$store.getters["organizations/activeOrganizationId"]
    },
    ...mapOrgGetters({
      isLiveCreditExhausted: {
        name: "billing/isLiveCreditExhausted",
        fallback: false,
      },
      usage: { name: "billing/usage", fallback: null },
      creditLots: { name: "billing/creditLots", fallback: null },
      hotwordDictionaries: { name: "hotwords/dictionaries", fallback: [] },
    }),
    voiceprintCollections() {
      return createOrganizationStoreAccessor(
        this.$store,
        this.organizationId,
      ).get("voiceprints/collections", [])
    },
    organizationSecurityLevel() {
      const organization = this.$store.getters[
        "organizations/getOrganizationById"
      ](this.organizationId)
      return organization?.securityLevel ?? DEFAULT_SECURITY_LEVEL
    },
    catalog() {
      return {
        // Without live minutes left, no profile: nothing can go live.
        profiles: this.isLiveCreditExhausted ? [] : this.loadedProfiles,
        // Likewise for the minutes transcribed once the audio is complete.
        services: this.isTranscriptionExhausted ? [] : this.loadedServices,
        collections: this.voiceprintCollections,
        speakerIdentificationEnabled: this.hasSpeakerIdentification,
      }
    },
    isSessionEnabled() {
      return this.hasSession
    },
    sources() {
      return [
        { name: "file", allowed: this.canUploadInOrganization },
        {
          name: "microphone",
          allowed:
            this.isSessionEnabled &&
            this.isAtLeastQuickMeeting &&
            this.canMicrophoneInOrganization,
        },
        {
          name: "visio",
          allowed:
            this.isSessionEnabled &&
            this.isAtLeastQuickMeeting &&
            this.canBotInOrganization,
        },
        {
          name: "session",
          allowed:
            this.isSessionEnabled &&
            this.isAtLeastMeetingManager &&
            this.canSessionInOrganization,
        },
      ]
        .filter((source) => source.allowed)
        .map(({ name }) => ({
          name,
          icon: SOURCE_ICONS[name],
          // A session takes at least one profile.
          disabled: name === "session" && !this.hasAnyProfile,
        }))
    },
    sourceIcon() {
      return SOURCE_ICONS[this.draft.source]
    },
    timingAvailability() {
      return computeTimingAvailability(this.draft.securityLevel, this.catalog)
    },
    engines() {
      return computeDraftEngines(this.draft, this.catalog)
    },
    speakerOptions() {
      return computeSpeakerOptions(this.draft, this.engines, this.catalog)
    },
    liveEngines() {
      return computeCompatibleProfiles(this.catalog.profiles, this.draft).map(
        (profile) => ({
          id: profile.id,
          name: profile.config.name,
          description: this.formatEngineLanguages(
            computeProfileLanguages(profile),
          ),
        }),
      )
    },
    offlineEngines() {
      return computeCompatibleServices(this.catalog.services, this.draft).map(
        (service) => ({
          id: service.serviceName,
          name: computeServiceName(service, this.$i18n.locale),
          description: this.formatServiceLanguages(service),
        }),
      )
    },
    offlineEngineLabel() {
      return this.draft.source === "file"
        ? this.$t("transcription_create.summary.engine")
        : this.$t("transcription_create.summary.offline_engine")
    },
    transcriptionRefusal() {
      return computeTranscriptionRefusal({
        usage: this.usage,
        lots: this.creditLots,
      })
    },
    isTranscriptionExhausted() {
      return Boolean(this.transcriptionRefusal)
    },
    filesMinutes() {
      return computeFilesMinutes(
        this.files.map((file) => this.fileDurations[file.id] ?? null),
      )
    },
    uploadRefusal() {
      return computeTranscriptionRefusal({
        usage: this.usage,
        lots: this.creditLots,
        requiredMinutes: this.filesMinutes.minutes,
      })
    },
    // What the server refused, otherwise what it would refuse.
    saasRefusalToShow() {
      return (
        this.saasRefusal ??
        (this.draft.source === "file"
          ? this.uploadRefusal
          : this.transcriptionRefusal)
      )
    },
    filesOverCredit() {
      if (!this.uploadRefusal?.remaining) return null
      return {
        ...this.filesMinutes,
        count: this.files.length,
        remaining: this.uploadRefusal.remaining,
      }
    },
    sourceNotice() {
      return computeSourceNotice({
        source: this.draft.source,
        timing: this.draft.timing,
        timingAvailability: this.timingAvailability,
        refusal: this.saasRefusalView,
        refusedCapability: this.saasRefusalToShow?.capability,
        isServerRefusal: Boolean(this.saasRefusal),
        isLiveCreditExhausted: this.isLiveCreditExhausted,
        canBuyLivePack: this.canBuyLivePack,
        filesOverCredit: this.filesOverCredit,
      })
    },
    // An upload stops at the first refused file, which stays first in line; its
    // name only helps among several (saasRefusalFormMixin).
    saasRefusalFileName() {
      return this.files.length > 1 ? this.files[0].value : null
    },
    isFolderPrivate() {
      const folder = createOrganizationStoreAccessor(
        this.$store,
        this.organizationId,
      ).get("folders/getFolderById")?.(this.draft.folderId)
      return folder?.visibility === "private"
    },
  },
  watch: {
    // The modal doesn't outlive the page, unless sending: it reports the outcome.
    $route() {
      if (!this.sending) this.close()
    },
    // Live minutes bought from the modal, or a list of speakers loaded late.
    isLiveCreditExhausted: "reconcileWithCatalog",
    isTranscriptionExhausted: "reconcileWithCatalog",
    voiceprintCollections: "reconcileWithCatalog",
  },
  async created() {
    // Opened from an org-less page, the active organization may have no
    // module yet
    const organizationStore = await ensureOrganizationStore(
      this.$store,
      this.organizationId,
    )
    // The folders the media can go to, read by the summary's folder field
    organizationStore
      .dispatch("folders/fetchFolders")
      .catch((error) => console.error("cannot load the folders", error))
    // The dictionaries offered by the summary's hotword field. Never the cached
    // list alone: someone else may have changed the favorite, shown as always
    // included.
    organizationStore
      .dispatch("hotwords/reload")
      .catch((error) =>
        console.error("cannot load the hotword dictionaries", error),
      )
    // The session source depends on the org's plan and live on its balance.
    await this.refreshUsage()
    const { profiles, services, hasAnyProfile } = await loadCatalog(
      this.organizationId,
    )
    this.loadedProfiles = profiles
    this.loadedServices = services
    this.hasAnyProfile = hasAnyProfile
    if (this.sources.length === 0) {
      this.close()
      this.$router.push({ name: "not_found" })
      return
    }
    this.draft = createDraft({
      source: (this.sources.find((s) => !s.disabled) ?? this.sources[0]).name,
      securityLevel: this.organizationSecurityLevel,
    })
    this.reconcile({})
    this.loading = false
  },
  methods: {
    close() {
      this.$emit("close")
    },
    setSending(sending) {
      this.sending = sending
      this.$emit("sending-change", sending)
    },
    // On the first step, notices wait for the summary to show them.
    reconcile(change) {
      const { draft, notices } = reconcileDraft(
        { ...this.draft, ...change },
        this.catalog,
      )
      this.draft = draft
      this.notices =
        this.view === "source" ? mergeNotices(this.notices, notices) : notices
    },
    reconcileWithCatalog() {
      if (this.draft) this.reconcile({})
    },
    clearFeedback() {
      this.saasRefusal = null
      this.error = null
    },
    updateDraft(change) {
      this.reconcile(change)
      this.clearFeedback()
    },
    // A refusal is about the files it was given: another selection may pass.
    updateFiles(files) {
      this.files = files
      this.clearFeedback()
      files.filter(this.isDurationUnread).forEach(this.readFileDuration)
    },
    isDurationUnread(file) {
      return !(file.id in this.fileDurations)
    },
    async readFileDuration(file) {
      this.$set(this.fileDurations, file.id, null)
      this.$set(this.fileDurations, file.id, await readMediaDuration(file.file))
    },
    // A refusal is solved from the first step: other files, another source.
    showRefusal(errorData) {
      this.saasRefusal = errorData
      this.backToSourceWithoutFeedback()
    },
    backToSource() {
      this.clearFeedback()
      this.backToSourceWithoutFeedback()
    },
    backToSourceWithoutFeedback() {
      this.notices = []
      this.view = "source"
    },
    changeLanguages(next) {
      this.updateDraft({
        languages: computeLanguageSelection(this.draft.languages, next),
      })
    },
    formatServiceLanguages(service) {
      const codes = computeServiceLanguages(service)
      return codes.includes(AUTO_LANGUAGE)
        ? this.$t("lang.automatic")
        : this.formatEngineLanguages(codes)
    },
    formatEngineLanguages(codes) {
      return this.$t("transcription_create.engine.languages", {
        languages: formatLanguageList(codes, this.$i18n.locale),
      })
    },

    async submit() {
      if (this.sending) return
      this.setSending(true)
      this.error = null
      this.saasRefusal = null
      switch (this.draft.source) {
        case "file":
          await this.submitFiles()
          break
        case "microphone":
          await this.submitMicrophone()
          break
        case "visio":
          await this.submitVisio()
          break
        default:
          console.error("Unknown transcription source", this.draft.source)
      }
      this.setSending(false)
    },
    async submitFiles() {
      const { draft } = this
      const { service } = this.engines
      const total = this.files.length
      this.uploadProgress = { index: 1, total, percent: 0 }
      const result = await uploadFiles(
        this.organizationId,
        [...this.files],
        (file) => buildConversationRequest(draft, service, file),
        {
          onProgress: this.updateUploadPercent,
          onFileSent: this.markFileSent,
        },
      )
      this.uploadProgress = null
      this.refreshUsage()
      if (result.success) {
        this.leaveForProcessedFiles()
      } else {
        this.showUploadFailure(result)
      }
    },
    updateUploadPercent(percent) {
      this.uploadProgress.percent = percent
    },
    // What was sent leaves the list: a new attempt starts from the failed file.
    markFileSent(file) {
      this.files = this.files.filter((other) => other !== file)
      this.uploadProgress = {
        ...this.uploadProgress,
        index: this.uploadProgress.index + 1,
        percent: 0,
      }
    },
    leaveForProcessedFiles() {
      bus.$emit("app_notif", {
        status: "success",
        message: this.$t("conversation.creation_success_message"),
        redirect: false,
        cantBeClosed: true,
      })
      this.leaveFor({
        name: "explore-processing",
        params: { organizationId: this.organizationId },
      })
    },
    showUploadFailure({ sent, total, errorCode, errorData }) {
      if (isSaasRefusal(errorData)) {
        this.showRefusal(errorData)
        if (sent > 0) {
          bus.$emit("app_notif", {
            status: "info",
            message: this.$tc(
              "conversation.conversation_creation_partially_sent",
              sent,
              { count: sent, total },
            ),
            timeout: null,
          })
        }
        return
      }
      this.error =
        errorCode === "FILE_TOO_LARGE"
          ? this.$t("conversation.file_too_big", {
              maxSize: errorData?.maxSize,
            })
          : this.$t(
              "conversation.conversation_creation_error_multiple_unknown",
              { count: sent, total },
            )
    },
    async submitMicrophone() {
      const result = await startMicrophoneSession(
        this.organizationId,
        buildQuickSessionRequest(this.draft, this.engines),
      )
      this.finishQuickSession(result)
    },
    async submitVisio() {
      const result = await startVisioSession(
        this.organizationId,
        buildQuickSessionRequest(this.draft, this.engines),
        (channelId) => buildBotRequest(this.draft, channelId),
      )
      this.finishQuickSession(result)
    },
    finishQuickSession({ success, errorData, botFailed }) {
      if (success) {
        this.leaveFor({
          name: "quick session",
          params: { organizationId: this.organizationId },
        })
      } else if (isSaasRefusal(errorData)) {
        this.showRefusal(errorData)
      } else {
        this.error = botFailed
          ? this.$t("quick_session.setup_visio.bot_error")
          : this.$t("quick_session.creation.start_error")
      }
    },
    // Closed first: going to the page already shown triggers no route change.
    leaveFor(route) {
      this.close()
      this.$router.push(route).catch(() => {})
    },
    // The sidebar gauges and the next refusal read the quota and the packs
    // from the store: keep them in step with what was just used or refused.
    async refreshUsage() {
      if (!this.isSaas) return
      try {
        await Promise.all([
          this.org.dispatch("billing/fetchUsage"),
          this.org.dispatch("billing/fetchCreditLots"),
        ])
      } catch (error) {
        console.error("Organization usage load failed", error)
      }
    },
  },
}
</script>
