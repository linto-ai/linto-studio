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
        <p class="m-muted">{{ statusLine }}</p>
        <RecordingPlayer v-if="value" :open-audio="openAudio" />
        <RecordingServerLinks
          v-if="value && recording.conversation.id"
          :conversation-id="recording.conversation.id"
          @share-document="$emit('share-document', $event)" />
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
            :label="$t('mobile.queue.rename')"
            :chevron="false"
            @click="startRename" />
          <ListRow
            icon="trash"
            :label="removeLabel"
            :hint="sent ? $t('mobile.library.discard_hint') : ''"
            :chevron="false"
            danger
            @click="$emit('remove', recording)" />
        </div>
      </template>
    </template>
  </BottomSheet>
</template>

<script>
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import ListRow from "@/mobile/components/ListRow.vue"
import RecordingPlayer from "@/mobile/components/record/RecordingPlayer.vue"
import RecordingServerLinks from "@/mobile/components/record/RecordingServerLinks.vue"
import { describeRecordingStatus } from "@/mobile/tools/describeRecordingStatus.js"

// One entry of the library: the local audio, what the server holds for
// it, and the actions on the entry.
export default {
  name: "RecordingSheet",
  components: { BottomSheet, ListRow, RecordingPlayer, RecordingServerLinks },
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
    sent() {
      return this.recording.status === "uploaded"
    },
    // Deleting a sent recording frees the phone only; an unsent one is
    // gone, its sending canceled when it started.
    removeLabel() {
      switch (this.recording.status) {
        case "uploaded":
          return this.$t("mobile.library.discard_audio")
        case "local":
          return this.$t("mobile.record.discard")
        default:
          return this.$t("mobile.library.cancel_upload")
      }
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
    statusLine() {
      return this.$t(this.status.label, {
        progress: this.recording.conversation.sendProgress,
        organization: this.organizationName,
      })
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

.m-recording__actions {
  border-radius: var(--m-radius);
  overflow: hidden;
  background: var(--m-surface-muted);
}
</style>
