<template>
  <div class="m-page">
    <PageHeader
      :title="$t('mobile.send.title')"
      :back-to="{ name: 'record' }" />
    <main class="m-page__content">
      <p v-if="!ready" class="m-muted">{{ $t("mobile.common.loading") }}</p>
      <form v-else class="m-send" @submit.prevent="send">
        <OrganizationTarget
          v-if="organization"
          :caption="$t('mobile.send.sending_to')"
          :name="organization.name"
          :personal="organization.personal"
          :show-audience="false"
          :changeable="organizations.length > 1"
          @change="showOrganizationPicker" />
        <p v-if="services.length === 0" class="m-muted">
          {{ $t("mobile.settings.no_service") }}
        </p>
        <TranscriptionOptionsFields
          v-else
          :value="choices"
          :services="services"
          :voice-collections="voiceCollections"
          :voice-identification-capable="voiceIdentificationCapable"
          :hotword-dictionaries="hotwordDictionaries"
          @input="updateChoices" />
        <footer class="m-send__footer">
          <NotificationBanner
            v-if="!online"
            variant="warning"
            icon="wifi-slash"
            align="start"
            role="status">
            {{ $t("mobile.record.offline_send") }}
          </NotificationBanner>
          <p class="m-muted m-send__cost">
            <PhIcon name="clock" size="xs" />
            {{ costLine }}
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            icon="upload-simple"
            :disabled="!canSend"
            :loading="sending"
            :label="$t('mobile.send.send_and_transcribe')" />
        </footer>
      </form>
    </main>
    <UploadableOrganizationPicker
      v-model="organizationPickerOpen"
      :current-id="recordingOrganizationId"
      @choose="chooseOrganization" />
  </div>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import PageHeader from "@/mobile/components/PageHeader.vue"
import OrganizationTarget from "@/mobile/components/record/send/OrganizationTarget.vue"
import TranscriptionOptionsFields from "@/mobile/components/record/send/TranscriptionOptionsFields.vue"
import UploadableOrganizationPicker from "@/mobile/components/record/send/UploadableOrganizationPicker.vue"
import { loadTranscriptionServices } from "@/mobile/services/transcription/loadTranscriptionServices.js"
import { loadTranscriptionCredit } from "@/mobile/services/billing/loadTranscriptionCredit.js"
import { loadVoiceCollections } from "@/mobile/services/voices/loadVoiceCollections.js"
import { apiGetHotwordDictionaries } from "@/api/studio-api/hotwordDictionary.js"
import {
  readTranscriptionPreferences,
  saveTranscriptionPreferences,
} from "@/api/localStorage/transcriptionPreferences.js"
import { computeTranscriptionChoices } from "@/mobile/tools/computeTranscriptionChoices.js"
import { computeConversationSettings } from "@/mobile/tools/computeConversationSettings.ts"
import { isSpeakerIdentificationCapable } from "@/mobile/tools/isSpeakerIdentificationCapable.js"
import { pickRecommendedService } from "@/mobile/tools/pickRecommendedService.js"
import { pickLanguageService } from "@/mobile/tools/pickLanguageService.js"
import { listSendOrganizations } from "@/mobile/tools/listSendOrganizations.js"
import { formatDurationShort } from "@/mobile/tools/formatDurationShort.js"
import { pickDefaultSendOrganization } from "@/mobile/tools/pickDefaultSendOrganization.js"
import {
  RECORDING_STATUS,
  SENDABLE_RECORDING_STATUSES,
} from "@/mobile/const/recordingStatus.js"
import { DEFAULT_MEMBERS_RIGHT } from "@/mobile/const/defaultMembersRight.js"

// The transcription options of a recording kept on the phone, and its
// sending (as a copy, for one sent already: see mobileRecordings/send).
// The organization and the members right come from the stop sheet or the
// recording's sheet (route query; without them, the active organization
// and its last right); the options start from what was last chosen for
// that organization, and are remembered for it when sending. Changing the
// organization starts again from its own options and right. Leaves for
// the Record page once sent, or when the recording cannot be sent.
export default {
  name: "MobileRecordSend",
  components: {
    PhIcon,
    NotificationBanner,
    PageHeader,
    OrganizationTarget,
    TranscriptionOptionsFields,
    UploadableOrganizationPicker,
  },
  data() {
    return {
      services: [],
      // TranscriptionChoices, voice collections, dictionaries and minutes
      // of the organization loadedOrganizationId; the form waits while
      // another one loads, so nothing of one organization is sent to another.
      choices: null,
      voiceCollections: [],
      hotwordDictionaries: [],
      credit: null,
      loadedOrganizationId: null,
      // Whether the model was picked in its field rather than defaulted: a
      // picked one is kept through a change of language when it can.
      serviceChosenByUser: false,
      organizationPickerOpen: false,
      sending: false,
      // Opened from the Record page (stop sheet or library sheet): going
      // back returns there instead of stacking another Record page in the
      // history.
      cameFromRecord: false,
      // The user left the page: pending loads must not navigate any more.
      left: false,
    }
  },
  beforeRouteEnter(to, from, next) {
    next((page) => {
      page.cameFromRecord = from.name === "record"
    })
  },
  beforeDestroy() {
    this.left = true
  },
  computed: {
    recording() {
      return this.$store.getters["mobileRecordings/byId"](
        this.$route.params.recordingId,
      )
    },
    recordingOrganizationId() {
      return this.$route.query.organization ?? null
    },
    // Without one given, the right last chosen for that organization.
    membersRight() {
      const right = Number(this.$route.query.right)
      return Number.isFinite(right)
        ? right
        : (readTranscriptionPreferences(this.recordingOrganizationId)
            ?.membersRight ?? DEFAULT_MEMBERS_RIGHT)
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
    ready() {
      return (
        Boolean(this.recording && this.choices) &&
        this.loadedOrganizationId === this.recordingOrganizationId
      )
    },
    online() {
      return this.$store.state.mobileNetwork.online
    },
    speakerIdentificationEnabled() {
      return this.$store.getters["apiStatus/hasSpeakerIdentification"]
    },
    voiceIdentificationCapable() {
      return isSpeakerIdentificationCapable(
        pickRecommendedService(this.services, this.choices.serviceName),
        this.speakerIdentificationEnabled,
      )
    },
    // The folder is left aside for now: the media lands in the inbox.
    sentChoices() {
      return {
        ...this.choices,
        membersRight: this.membersRight,
        folderId: null,
      }
    },
    conversationSettings() {
      return computeConversationSettings(
        this.services,
        this.sentChoices,
        this.speakerIdentificationEnabled,
      )
    },
    // A recording sent already goes as a copy (see mobileRecordings/send).
    sendsCopy() {
      return this.recording.status === RECORDING_STATUS.UPLOADED
    },
    sentName() {
      return this.sendsCopy
        ? this.$t("mobile.library.copy_name", { name: this.recording.name })
        : this.recording.name
    },
    canSend() {
      return (
        this.online &&
        !this.sending &&
        Boolean(this.organization) &&
        Boolean(this.conversationSettings.transcription)
      )
    },
    costLine() {
      const duration = formatDurationShort(this.recording.audio.durationMs)
      const minutes = this.credit?.minutes
      return minutes == null
        ? this.$t("mobile.send.cost", { duration })
        : this.$t("mobile.send.cost_with_minutes", {
            duration,
            minutes: formatDurationShort(minutes * 60_000),
            organization: this.organization?.name ?? "",
          })
    },
  },
  watch: {
    "$route.query.organization"() {
      this.prepareOrganization()
    },
    // Opened offline, the page gets its services once the network is back.
    async online(online) {
      if (!online || this.services.length > 0 || !this.recording) return
      this.services = await loadTranscriptionServices()
      this.prepareOrganization()
    },
  },
  async created() {
    await this.$store.dispatch("mobileRecordings/load")
    if (!SENDABLE_RECORDING_STATUSES.includes(this.recording?.status)) {
      this.leave()
      return
    }
    this.services = await loadTranscriptionServices()
    switch (true) {
      case this.left:
        break
      case Boolean(this.organization):
        this.prepareOrganization()
        break
      default:
        // None given, or not one the user can send to (any more).
        this.chooseOrganization(
          pickDefaultSendOrganization(
            this.organizations,
            this.$store.getters["organizations/activeOrganizationId"],
          ),
        )
    }
  },
  methods: {
    // The organization's voices, dictionaries, remembered choices and
    // minutes. Answers for an organization the user left meanwhile are
    // dropped.
    async prepareOrganization() {
      const organizationId = this.recordingOrganizationId
      const [collections, dictionaries, credit] = await Promise.all([
        this.speakerIdentificationEnabled
          ? loadVoiceCollections(organizationId)
          : [],
        apiGetHotwordDictionaries(organizationId),
        loadTranscriptionCredit(this.$store, organizationId),
      ])
      if (organizationId !== this.recordingOrganizationId) return
      this.voiceCollections = collections
      this.hotwordDictionaries = dictionaries ?? []
      this.credit = credit
      this.choices = computeTranscriptionChoices(
        this.services,
        readTranscriptionPreferences(organizationId),
        this.recording.locale,
        collections,
      )
      this.serviceChosenByUser = false
      this.loadedOrganizationId = organizationId
    },
    // The model follows the language, as in the "new transcription" modal:
    // one the user picked stays when it takes the new language, otherwise
    // the recommended one for it replaces it.
    updateChoices(choices) {
      if (choices.serviceName !== this.choices.serviceName) {
        this.serviceChosenByUser = true
      }
      switch (true) {
        case choices.language === this.choices.language:
          this.choices = choices
          break
        default: {
          const service = pickLanguageService(
            this.services,
            choices.language,
            this.serviceChosenByUser ? choices.serviceName : null,
          )
          this.choices = {
            ...choices,
            serviceName: service?.serviceName ?? null,
          }
        }
      }
    },
    showOrganizationPicker() {
      this.organizationPickerOpen = true
    },
    // An unchanged choice is ignored (the router refuses the same route).
    // The right starts from what was last chosen for that organization.
    chooseOrganization(organizationId) {
      if (organizationId === this.recordingOrganizationId) return
      const right =
        readTranscriptionPreferences(organizationId)?.membersRight ??
        DEFAULT_MEMBERS_RIGHT
      this.$router
        .replace({
          query: {
            ...this.$route.query,
            organization: organizationId,
            right: String(right),
          },
        })
        .catch(() => {})
    },
    async send() {
      if (!this.canSend) return
      this.sending = true
      const queued = await this.queueRecording()
      switch (true) {
        case !queued:
          this.$store.dispatch(
            "system/showError",
            this.$t("mobile.send.failed"),
          )
          this.sending = false
          break
        default:
          saveTranscriptionPreferences(
            this.recordingOrganizationId,
            this.sentChoices,
          )
          this.leave()
      }
    },
    // Whether the store queued it; a failure to write is logged.
    async queueRecording() {
      try {
        return await this.$store.dispatch("mobileRecordings/send", {
          id: this.recording.id,
          name: this.sentName,
          keepAudio: this.recording.keepAudio,
          organizationId: this.recordingOrganizationId,
          settings: this.conversationSettings,
        })
      } catch (error) {
        console.error("cannot send the recording", error)
        return false
      }
    },
    leave() {
      if (this.left) return
      switch (true) {
        case this.cameFromRecord:
          this.$router.back()
          break
        default:
          this.$router.replace({ name: "record" }).catch(() => {})
      }
    },
  },
}
</script>

<style scoped>
/* The form takes the page's height: the footer and its button sit at the
   bottom of the screen, after the fields when they run longer. */
.m-send {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--m-space-4);
}

.m-send__footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--m-space-2);
  padding-top: var(--m-space-3);
  border-top: 1px solid var(--m-divider);
}

.m-send__cost {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--m-space-1);
  margin: 0;
  font-size: var(--m-font-size-sm);
}
</style>
