<template>
  <div class="m-options">
    <label class="m-field">
      <span class="m-field__label">{{ $t("mobile.settings.language") }}</span>
      <span class="m-field__select">
        <select
          class="m-field__control"
          :value="value.language"
          @change="update('language', $event.target.value)">
          <option
            v-for="language in languageOptions"
            :key="language.code"
            :value="language.code">
            {{ language.label }}
          </option>
        </select>
        <span class="m-field__caret" aria-hidden="true">
          <PhIcon name="caret-down" size="xs" />
        </span>
      </span>
    </label>
    <SelectField
      v-if="modelItems.length > 1"
      :label="$t('mobile.send.model')"
      :items="modelItems"
      :value="value.serviceName"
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
    <label v-if="speakersSeparated" class="m-field">
      <span class="m-field__label">{{ $t("mobile.send.speaker_count") }}</span>
      <span class="m-field__select">
        <select
          class="m-field__control"
          :value="value.speakerCount"
          @change="update('speakerCount', Number($event.target.value))">
          <option :value="0">{{ $t("mobile.send.speaker_count_auto") }}</option>
          <option v-for="count in speakerCounts" :key="count" :value="count">
            {{ count }}
          </option>
        </select>
        <span class="m-field__caret" aria-hidden="true">
          <PhIcon name="caret-down" size="xs" />
        </span>
      </span>
    </label>
    <SelectField
      v-if="
        voiceIdentificationCapable && speakersSeparated && voiceItems.length > 0
      "
      multiple
      cropDescriptions
      :label="$t('mobile.settings.speaker_identification')"
      :items="voiceItems"
      :value="value.voiceCollections"
      :placeholder="$t('mobile.settings.speaker_identification_none')"
      @input="update('voiceCollections', $event)" />
    <HotwordDictionariesField
      :value="value.hotwordDictionaries"
      :dictionaries="hotwordDictionaries"
      @input="update('hotwordDictionaries', $event)" />
  </div>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import { AUTO_LANGUAGE } from "@/const/transcriptionCreate.js"
import SelectField from "@/mobile/components/SelectField.vue"
import ToggleRow from "@/mobile/components/ToggleRow.vue"
import HotwordDictionariesField from "@/mobile/components/record/send/HotwordDictionariesField.vue"
import { computeLanguageServices } from "@/mobile/tools/computeLanguageServices.js"
import { computeOfferedLanguages } from "@/mobile/tools/computeOfferedLanguages.js"
import { pickRecommendedService } from "@/mobile/tools/pickRecommendedService.js"
import { computeLanguageCode } from "@/tools/computeLanguageCode.js"
import formatLanguage from "@/tools/formatLanguage.js"
import getDescriptionByLanguage from "@/tools/getDescriptionByLanguage.js"
import { computeServiceLanguages } from "@/tools/transcriptionCreate/computeServiceLanguages.js"
import { computeLanguageGroups } from "@/tools/transcriptionCreate/computeLanguageGroups.js"
import { computeVoiceCollectionItems } from "@/tools/voiceprint/computeVoiceCollectionItems.js"

const MAX_SPEAKER_COUNT = 10
// Services shown up to this many languages by name; more is "multilingual".
const MAX_NAMED_LANGUAGES = 2

// How a recording is transcribed: the language first, which decides the
// models offered (the field shows only when there is a choice), speaker
// separation, expected number of speakers, the enrolled voices to recognize
// and the dictionaries of words to favour. The parent keeps the model able
// to take the language (see pickLanguageService).
// v-model: TranscriptionChoices; every edit emits the whole choices.
export default {
  name: "TranscriptionOptionsFields",
  components: { HotwordDictionariesField, PhIcon, SelectField, ToggleRow },
  props: {
    value: { type: Object, required: true },
    services: { type: Array, required: true },
    voiceCollections: { type: Array, default: () => [] },
    voiceIdentificationCapable: { type: Boolean, default: false },
    hotwordDictionaries: { type: Array, default: () => [] },
  },
  computed: {
    // Detection first, then the suggested languages, then by name
    languageOptions() {
      const locale = this.$i18n.locale
      const offered = computeOfferedLanguages(this.services)
      const explicit = offered
        .filter((code) => code !== AUTO_LANGUAGE)
        .map((code) => ({ code }))
      const detection = offered.includes(AUTO_LANGUAGE)
        ? [{ code: AUTO_LANGUAGE, label: this.$t("lang.automatic") }]
        : []
      return [...detection, ...computeLanguageGroups(explicit, locale)]
    },
    modelItems() {
      return computeLanguageServices(this.services, this.value.language).map(
        (service) => ({
          id: service.serviceName,
          name: getDescriptionByLanguage(
            service.desc,
            this.$i18n.locale,
            service.serviceName,
          ),
          description: this.serviceLanguagesLabel(service),
        }),
      )
    },
    currentService() {
      return pickRecommendedService(this.services, this.value.serviceName)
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
    voiceItems() {
      return computeVoiceCollectionItems(this.voiceCollections, (key) =>
        this.$t(key),
      )
    },
  },
  methods: {
    update(key, fieldValue) {
      this.$emit("input", { ...this.value, [key]: fieldValue })
    },
    serviceLanguagesLabel(service) {
      const languages = computeServiceLanguages(service)
      const multilingual =
        languages.includes(AUTO_LANGUAGE) ||
        languages.length > MAX_NAMED_LANGUAGES
      return multilingual
        ? this.$t("mobile.send.multilingual")
        : languages
            .map((code) =>
              formatLanguage(computeLanguageCode(code), {
                locale: this.$i18n.locale,
              }),
            )
            .join(", ")
    },
  },
}
</script>

<style scoped>
.m-options {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-4);
}
</style>
