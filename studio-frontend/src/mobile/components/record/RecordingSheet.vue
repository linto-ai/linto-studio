<template>
  <BottomSheet
    :value="value"
    :title="recording ? recording.name : ''"
    @input="$emit('input', $event)">
    <template v-if="recording">
      <form
        v-if="renaming"
        class="m-recording__rename"
        @submit.prevent="submitRename">
        <input
          v-model="newName"
          type="text"
          required
          maxlength="200"
          :aria-label="$t('mobile.record.name')" />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          :label="$t('mobile.common.confirm')" />
      </form>
      <template v-else>
        <p class="m-muted m-recording__status">
          <PhIcon :name="statusIcon" size="xs" />
          {{ statusLine }}
        </p>
        <RecordingOnlineCard
          v-if="value && sent && recording.conversation.id"
          :conversation-id="recording.conversation.id"
          :organization-name="organizationName"
          :sent-at="recording.conversation.sentAt"
          @share-document="$emit('share-document', $event)" />
        <RecordingPlayer v-if="value" :open-audio="openAudio" />
        <Button
          v-if="local"
          variant="primary"
          size="lg"
          block
          icon="sparkle"
          :label="$t('mobile.library.send_and_transcribe')"
          @click="$emit('send', recording)" />
        <div class="m-recording__actions">
          <ListRow
            v-if="retryLabel"
            :icon="retryIcon"
            :label="retryLabel"
            :chevron="false"
            @click="$emit('retry', recording)" />
          <ListRow
            icon="share-network"
            :label="$t('mobile.library.share_audio')"
            :chevron="false"
            @click="$emit('share-audio', recording)" />
          <ListRow
            icon="pencil-simple"
            :label="renameLabel"
            :chevron="false"
            @click="startRename" />
          <ListRow
            v-if="sent"
            icon="sparkle"
            :label="$t('mobile.library.send_again')"
            :chevron="false"
            @click="$emit('send', recording)" />
          <ListRow
            icon="trash"
            :label="removeLabel"
            :hint="removeHint"
            :chevron="false"
            danger
            @click="$emit('remove', recording)" />
        </div>
      </template>
    </template>
  </BottomSheet>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import ListRow from "@/mobile/components/ListRow.vue"
import RecordingPlayer from "@/mobile/components/record/RecordingPlayer.vue"
import RecordingOnlineCard from "@/mobile/components/record/RecordingOnlineCard.vue"
import { describeRecordingStatus } from "@/mobile/tools/describeRecordingStatus.js"
import { formatDurationShort } from "@/mobile/tools/formatDurationShort.js"
import { formatFileSize } from "@/mobile/tools/formatFileSize.js"
import { RECORDING_STATUS } from "@/mobile/const/recordingStatus.js"

// One entry of the library: the local audio, what the server holds for
// it, and the actions on the entry. A recording never sent offers to send
// it ("send"), one sent already to send a copy of it (another
// transcription, the online one kept); the others show where their sending
// stands.
export default {
  name: "RecordingSheet",
  components: {
    PhIcon,
    BottomSheet,
    ListRow,
    RecordingPlayer,
    RecordingOnlineCard,
  },
  props: {
    value: { type: Boolean, default: false },
    recording: { type: Object, default: null },
    // Opens the recording's audio for the player (see RecordingPlayer).
    openAudio: { type: Function, required: true },
    online: { type: Boolean, default: true },
    // Name of the organization it is sent to; empty while unsent.
    organizationName: { type: String, default: "" },
    // Transcription minutes available in that organization, null when not
    // counted or unknown
    creditMinutes: { type: Number, default: null },
  },
  data() {
    return { renaming: false, newName: "" }
  },
  computed: {
    local() {
      return this.recording.status === RECORDING_STATUS.LOCAL
    },
    sent() {
      return this.recording.status === RECORDING_STATUS.UPLOADED
    },
    // A sent recording is renamed here only, not online.
    renameLabel() {
      return this.sent
        ? this.$t("mobile.library.rename_on_phone")
        : this.$t("mobile.queue.rename")
    },
    // Deleting a sent recording frees the phone only; an unsent one is
    // gone, its sending canceled when it started.
    removeLabel() {
      return this.local || this.sent
        ? this.$t("mobile.library.delete_from_phone")
        : this.$t("mobile.library.cancel_upload")
    },
    removeHint() {
      return this.sent
        ? this.$t("mobile.library.online_version_kept", {
            organization: this.organizationName,
          })
        : ""
    },
    status() {
      return describeRecordingStatus(
        this.recording,
        this.online,
        this.creditMinutes,
      )
    },
    // A quota refusal is sent again only once the minutes cover it, and on
    // the user's word: it consumes the organization's minutes.
    retryLabel() {
      switch (this.status.key) {
        case "error":
          return this.$t("mobile.library.retry")
        case "ready_to_transcribe":
          return this.$t("mobile.library.transcribe_now")
        default:
          return ""
      }
    },
    retryIcon() {
      return this.status.key === "ready_to_transcribe"
        ? "sparkle"
        : "arrow-clockwise"
    },
    statusIcon() {
      return this.local || this.sent ? "device-mobile" : this.status.icon
    },
    statusLine() {
      switch (true) {
        case this.local:
          return this.$t("mobile.library.local_never_sent")
        case this.sent:
          return this.$t("mobile.library.local_copy", {
            duration: formatDurationShort(this.recording.audio.durationMs),
            size: formatFileSize(this.recording.audio.sizeBytes),
          })
        default:
          return this.$t(this.status.label, {
            progress: this.recording.conversation.sendProgress,
            organization: this.organizationName,
          })
      }
    },
  },
  watch: {
    value(open) {
      if (!open) this.renaming = false
    },
  },
  methods: {
    startRename() {
      this.newName = this.recording.name
      this.renaming = true
    },
    submitRename() {
      this.$emit("rename", { recording: this.recording, name: this.newName })
      this.renaming = false
    },
  },
}
</script>

<style scoped>
.m-recording__rename {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
}

.m-recording__rename input {
  font: inherit;
  font-size: var(--m-font-size);
  color: var(--m-text);
  min-height: 48px;
  padding: 0 var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius-sm);
  background: var(--m-surface);
}

.m-recording__status {
  display: flex;
  align-items: center;
  gap: var(--m-space-1);
  margin: 0;
}

.m-recording__actions {
  border-radius: var(--m-radius);
  overflow: hidden;
  background: var(--m-surface-muted);
}
</style>
