<template>
  <div class="m-options">
    <TranscriptionModelField
      :value="value.serviceName"
      :services="services"
      @input="update('serviceName', $event)" />
    <ToggleRow
      :value="value.diarization"
      :label="$t('mobile.settings.diarization')"
      :hint="
        supportsDiarization
          ? $t('mobile.send.diarization_hint')
          : $t('mobile.settings.no_diarization')
      "
      :disabled="!supportsDiarization"
      @input="update('diarization', $event)" />
    <div class="m-options__pair">
      <label class="m-options__field">
        <span>{{ $t("mobile.settings.language") }}</span>
        <select
          :value="value.language"
          @change="update('language', $event.target.value)">
          <option
            v-for="language in languages"
            :key="language"
            :value="language">
            {{ languageLabel(language) }}
          </option>
        </select>
      </label>
      <label class="m-options__field">
        <span>{{ $t("mobile.send.speaker_count") }}</span>
        <select
          :value="value.speakerCount"
          :disabled="!speakersSeparated"
          @change="update('speakerCount', Number($event.target.value))">
          <option :value="0">{{ $t("mobile.send.speaker_count_auto") }}</option>
          <option v-for="count in speakerCounts" :key="count" :value="count">
            {{ count }}
          </option>
        </select>
      </label>
    </div>
    <VoiceCollectionsField
      v-if="voiceIdentificationCapable && speakersSeparated"
      :value="value.voiceCollections"
      :collections="voiceCollections"
      :organization-id="organizationId"
      @input="update('voiceCollections', $event)" />
    <HotwordDictionariesField
      v-if="hotwordDictionaries.length > 0"
      :value="value.hotwordDictionaries"
      :dictionaries="hotwordDictionaries"
      @input="update('hotwordDictionaries', $event)" />
  </div>
</template>

<script>
import ToggleRow from "@/mobile/components/ToggleRow.vue"
import TranscriptionModelField from "@/mobile/components/record/send/TranscriptionModelField.vue"
import VoiceCollectionsField from "@/mobile/components/record/send/VoiceCollectionsField.vue"
import HotwordDictionariesField from "@/mobile/components/record/send/HotwordDictionariesField.vue"
import { pickRecommendedService } from "@/mobile/tools/pickRecommendedService.js"

const MAX_SPEAKER_COUNT = 10

// How a recording is transcribed: service, speaker separation, language,
// expected number of speakers, the enrolled voices to recognize and the
// dictionaries of words to favour.
// v-model: TranscriptionChoices; every edit emits the whole choices.
export default {
  name: "TranscriptionOptionsFields",
  components: {
    ToggleRow,
    TranscriptionModelField,
    VoiceCollectionsField,
    HotwordDictionariesField,
  },
  props: {
    value: { type: Object, required: true },
    services: { type: Array, required: true },
    voiceCollections: { type: Array, default: () => [] },
    voiceIdentificationCapable: { type: Boolean, default: false },
    hotwordDictionaries: { type: Array, default: () => [] },
    // Whose voice collections these are.
    organizationId: { type: String, required: true },
  },
  computed: {
    currentService() {
      return pickRecommendedService(this.services, this.value.serviceName)
    },
    languages() {
      return (this.currentService?.language || "*").split(",")
    },
    supportsDiarization() {
      return (this.currentService?.sub_services?.diarization?.length ?? 0) > 0
    },
    speakersSeparated() {
      return this.supportsDiarization && this.value.diarization
    },
    speakerCounts() {
      return Array.from({ length: MAX_SPEAKER_COUNT }, (_, index) => index + 1)
    },
  },
  methods: {
    update(key, fieldValue) {
      this.$emit("input", { ...this.value, [key]: fieldValue })
    },
    languageLabel(language) {
      return language === "*"
        ? this.$t("lang.automatic")
        : this.$t(`lang.${language.slice(0, 2)}`)
    },
  },
}
</script>

<style scoped>
.m-options {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
}

.m-options__pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--m-space-3);
}

.m-options__field {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
  min-width: 0;
  font-size: var(--m-font-size-sm);
  color: var(--m-text-muted);
}

.m-options__field select {
  font: inherit;
  font-size: var(--m-font-size);
  color: var(--m-text);
  min-height: 48px;
  padding: 0 var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius-sm);
  background: var(--m-surface);
}

.m-options__field select:disabled {
  color: var(--m-text-disabled);
}
</style>
