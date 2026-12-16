<template>
  <TranscriptionCreateFrame
    :title="$t('transcription_create.title')"
    @close="$emit('close')"
    @submit="submit">
    <fieldset class="source-step__sources flex col gap-small">
      <legend class="source-step__legend">
        {{ $t("transcription_create.source.question") }}
      </legend>
      <div class="flex gap-small wrap">
        <RadioCard
          v-for="source in sources"
          :key="source.name"
          name="transcription-source"
          :choiceValue="source.name"
          :icon="source.icon"
          :disabled="source.disabled"
          :label="$t(`transcription_create.source.${source.name}`)"
          :value="draft.source"
          @input="$emit('change', { source: $event })" />
      </div>
    </fieldset>

    <!-- The notice sits next to its cause: above the files, they don't push
         it away; under the timing, it answers the choice just made. -->
    <template v-if="draft.source === 'file'">
      <SourceNoticeBanner
        v-if="notice"
        :notice="notice"
        :refusal="refusal"
        :organizationId="organizationId" />

      <ConversationCreateAudio
        :value="files"
        :durations="fileDurations"
        @input="$emit('update-files', $event)" />
    </template>

    <NotificationBanner
      v-else-if="draft.source === 'session'"
      variant="info"
      icon="info"
      align="start">
      {{ $t("transcription_create.source.session_next_step") }}
    </NotificationBanner>

    <QuickSessionPlaceholder v-else-if="isQuickSessionRunning" />

    <template v-else>
      <VisioFields
        v-if="draft.source === 'visio'"
        :value="draft.visio"
        :urlError="visioUrlError"
        @input="$emit('change', { visio: $event })" />

      <div class="form-field flex col gap-small">
        <span class="field-label">
          {{ $t("transcription_create.timing.label") }}
        </span>
        <SegmentedControl
          block
          :value="draft.timing"
          :options="timingChoices"
          :ariaLabel="$t('transcription_create.timing.label')"
          @input="chooseTiming" />
      </div>

      <SourceNoticeBanner
        v-if="notice"
        :notice="notice"
        :refusal="refusal"
        :organizationId="organizationId" />

      <FormCheckbox
        v-if="draft.timing === 'live'"
        :field="keepAudioField"
        :value="draft.keepAudio"
        @input="$emit('change', { keepAudio: $event })" />
    </template>

    <SecurityLevelSelector
      v-if="showSecurityLevel"
      class="source-step__security-level"
      :value="draft.securityLevel"
      :minLevel="minSecurityLevel"
      @input="$emit('change', { securityLevel: $event })" />

    <template #footer>
      <Button type="button" variant="text" @click="$emit('close')">
        {{ $t("transcription_create.cancel") }}
      </Button>
      <Button
        v-if="draft.source === 'session'"
        variant="primary"
        :to="sessionCreateRoute"
        @click.native="$emit('close')">
        {{ $t("transcription_create.source.session_create") }}
      </Button>
      <Button v-else type="submit" variant="primary" :disabled="!canContinue">
        {{ $t("transcription_create.next") }}
      </Button>
    </template>
  </TranscriptionCreateFrame>
</template>
<script>
import EMPTY_FIELD from "@/const/emptyField.js"
import { TIMINGS } from "@/const/transcriptionCreate.js"
import { testVisioUrl } from "@/tools/fields/testVisioUrl"
import { getEnv } from "@/tools/getEnv"
import { isSourceStepComplete } from "@/tools/transcriptionCreate/isSourceStepComplete.js"

import ConversationCreateAudio from "@/components/ConversationCreateAudio.vue"
import QuickSessionPlaceholder from "@/components/QuickSessionPlaceholder.vue"
import SecurityLevelSelector from "@/components/SecurityLevelSelector.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import SegmentedControl from "@/components/molecules/SegmentedControl.vue"
import RadioCard from "./RadioCard.vue"
import SourceNoticeBanner from "./SourceNoticeBanner.vue"
import TranscriptionCreateFrame from "./TranscriptionCreateFrame.vue"
import VisioFields from "./VisioFields.vue"

export default {
  name: "SourceStep",
  components: {
    ConversationCreateAudio,
    QuickSessionPlaceholder,
    SecurityLevelSelector,
    NotificationBanner,
    FormCheckbox,
    SegmentedControl,
    RadioCard,
    SourceNoticeBanner,
    TranscriptionCreateFrame,
    VisioFields,
  },
  props: {
    draft: { type: Object, required: true },
    files: { type: Array, required: true },
    // Seconds by file id. null when unknown or not read yet.
    fileDurations: { type: Object, required: true },
    // [{ name, icon, disabled }]
    sources: { type: Array, required: true },
    minSecurityLevel: { type: Number, required: true },
    // See computeSourceNotice
    notice: { type: Object, default: null },
    // Response body of the refusal behind the notice
    refusal: { type: Object, default: null },
    isQuickSessionRunning: { type: Boolean, default: false },
    organizationId: { type: String, required: true },
  },
  data() {
    return {
      keepAudioField: {
        ...EMPTY_FIELD,
        label: this.$t("session.create_page.keep_audio_label"),
      },
    }
  },
  computed: {
    // Always all offered: the notice tells what the chosen one lacks.
    timingChoices() {
      return TIMINGS.map((name) => ({
        name,
        label: this.$t(`transcription_create.timing.${name}`),
      }))
    },
    isRecording() {
      return ["microphone", "visio"].includes(this.draft.source)
    },
    showSecurityLevel() {
      return (
        getEnv("VUE_APP_ENABLE_SECURITY_LEVEL") === "true" &&
        this.draft.source !== "session" &&
        !(this.isRecording && this.isQuickSessionRunning)
      )
    },
    canContinue() {
      return (
        !(this.isRecording && this.isQuickSessionRunning) &&
        !this.notice &&
        !this.visioUrlError &&
        isSourceStepComplete(this.draft, this.files)
      )
    },
    // Each provider can restrict the URLs it accepts.
    visioUrlError() {
      const { url, provider } = this.draft.visio
      if (this.draft.source !== "visio" || !url.trim() || !provider) return null
      const field = { value: url }
      testVisioUrl(field, this.$t.bind(this), provider)
      return field.error
    },
    sessionCreateRoute() {
      return {
        name: "sessions create",
        params: { organizationId: this.organizationId },
      }
    },
  },
  methods: {
    chooseTiming(timing) {
      this.$emit("change", { timing, timingChosenByUser: true })
    },
    submit() {
      if (this.canContinue) this.$emit("next")
    },
  },
}
</script>
<style lang="scss" scoped>
.source-step__sources {
  margin: 0;
  padding: 0;
  border: 0;
}

.source-step__security-level :deep(select) {
  width: 100%;
  max-width: none;
}

.source-step__legend {
  padding: 0;
  margin-bottom: var(--small-gap);
  font-weight: 600;
}
</style>
