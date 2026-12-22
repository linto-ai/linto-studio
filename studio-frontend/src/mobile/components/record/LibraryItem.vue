<template>
  <li class="m-library-item">
    <button
      type="button"
      class="m-library-item__main"
      @click="$emit('open', recording)">
      <span class="m-library-item__body">
        <span class="m-library-item__name">{{ recording.name }}</span>
        <span class="m-muted">{{ details }}</span>
        <span
          class="m-library-item__status"
          :class="`m-library-item__status--${status.tone}`">
          <span class="m-library-item__status-icon">
            <PhIcon :name="status.icon" size="xs" />
          </span>
          {{ statusLabel }}
        </span>
        <span
          v-if="errorMessage"
          class="m-library-item__status"
          :class="`m-library-item__status--${status.tone}`">
          {{ errorMessage }}
        </span>
      </span>
      <PhIcon name="caret-right" size="sm" class="m-muted" />
    </button>
    <progress
      v-if="recording.status === 'uploading'"
      class="m-library-item__progress"
      :value="recording.conversation.sendProgress"
      max="100"></progress>
  </li>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import { formatDurationShort } from "@/mobile/tools/formatDurationShort.js"
import { formatFileSize } from "@/mobile/tools/formatFileSize.js"
import { formatMediaDate } from "@/mobile/tools/formatMediaDate.js"
import { describeRecordingStatus } from "@/mobile/tools/describeRecordingStatus.js"

// One recording on the phone: its name, when and how long, and where it
// stands (only here, being sent to an organization, also online there).
export default {
  name: "LibraryItem",
  components: { PhIcon },
  props: {
    recording: { type: Object, required: true },
    // Name of the organization it is sent to; empty while unsent.
    organizationName: { type: String, default: "" },
    online: { type: Boolean, default: true },
    // Transcription minutes left in that organization and when its quota
    // renews, for a recording waiting for them
    creditMinutes: { type: Number, default: null },
    creditResetAt: { type: String, default: null },
  },
  computed: {
    details() {
      const date = formatMediaDate(
        new Date(this.recording.createdAt).toISOString(),
        this.$i18n.locale,
      )
      const duration = formatDurationShort(this.recording.audio.durationMs)
      const size = formatFileSize(this.recording.audio.sizeBytes)
      return `${date} · ${duration} · ${size}`
    },
    status() {
      return describeRecordingStatus(
        this.recording,
        this.online,
        this.creditMinutes,
      )
    },
    statusLabel() {
      return this.$t(this.status.label, {
        progress: this.recording.conversation.sendProgress,
        organization: this.organizationName,
      })
    },
    errorMessage() {
      const error = this.recording.conversation.sendError
      if (this.recording.status !== "error" || !error) return ""
      if (this.status.key === "ready_to_transcribe") {
        return this.$t("mobile.queue.ready_to_transcribe_hint")
      }
      if (this.status.key === "waiting_credit" && this.creditResetAt) {
        return this.$t("mobile.queue.waiting_credit_until", {
          date: formatMediaDate(this.creditResetAt, this.$i18n.locale),
        })
      }
      return this.$t(`mobile.queue.error_${error.code}`, {
        maxSize: error.maxSize,
      })
    },
  },
}
</script>

<style scoped>
.m-library-item + .m-library-item {
  border-top: 1px solid var(--m-divider);
}

.m-library-item__main {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--m-space-2);
  min-height: 64px;
  padding: var(--m-space-2) var(--m-space-3);
  border: none;
  background: transparent;
  text-align: left;
  font: inherit;
  color: inherit;
}

.m-library-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--m-font-size-sm);
}

.m-library-item__name {
  font-size: var(--m-font-size);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Info and success colors are too light for small text: they tint the
   icon only, the text stays muted. */
.m-library-item__status {
  display: flex;
  align-items: center;
  gap: var(--m-space-1);
  color: var(--m-text-muted);
}

.m-library-item__status-icon {
  display: inline-flex;
}

.m-library-item__status--info .m-library-item__status-icon {
  color: var(--m-info);
}

.m-library-item__status--success .m-library-item__status-icon {
  color: var(--m-primary);
}

.m-library-item__status--warning {
  color: var(--m-warning-text);
}

.m-library-item__status--danger {
  color: var(--m-danger);
}

.m-library-item__progress {
  display: block;
  width: calc(100% - 2 * var(--m-space-3));
  height: 4px;
  margin: 0 var(--m-space-3) var(--m-space-2);
  accent-color: var(--m-primary);
}
</style>
