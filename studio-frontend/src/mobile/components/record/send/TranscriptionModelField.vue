<template>
  <fieldset class="m-model">
    <legend class="m-model__legend">{{ $t("mobile.send.model") }}</legend>
    <label
      v-for="service in services"
      :key="service.serviceName"
      class="m-model__option">
      <input
        type="radio"
        name="transcription-model"
        :value="service.serviceName"
        :checked="service.serviceName === value"
        @change="$emit('input', service.serviceName)" />
      <span class="m-model__text">
        <span class="m-model__name">{{ serviceLabel(service) }}</span>
        <span class="m-muted m-model__languages">
          {{ languagesLabel(service) }}
        </span>
      </span>
    </label>
  </fieldset>
</template>

<script>
import getDescriptionByLanguage from "@/tools/getDescriptionByLanguage.js"

// Services shown up to this many languages by name; more is "multilingual".
const MAX_NAMED_LANGUAGES = 2

// The transcription service, one card per service offered. v-model: the
// service name.
export default {
  name: "TranscriptionModelField",
  props: {
    value: { type: String, default: null },
    services: { type: Array, required: true },
  },
  methods: {
    serviceLabel(service) {
      return getDescriptionByLanguage(
        service.desc,
        this.$i18n.locale,
        service.serviceName,
      )
    },
    languagesLabel(service) {
      const languages = (service.language || "*").split(",")
      const multilingual =
        languages.includes("*") || languages.length > MAX_NAMED_LANGUAGES
      return multilingual
        ? this.$t("mobile.send.multilingual")
        : languages
            .map((code) => this.$t(`lang.${code.slice(0, 2)}`))
            .join(", ")
    },
  },
}
</script>

<style scoped>
.m-model {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-2);
  margin: 0;
  padding: 0;
  border: none;
}

.m-model__legend {
  padding: 0 0 var(--m-space-2);
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

.m-model__option {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
  min-height: var(--m-tap);
  padding: var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius);
  background: var(--m-surface);
  cursor: pointer;
}

.m-model__option:has(input:checked) {
  border-color: var(--m-primary);
  background: var(--m-primary-soft);
}

.m-model__option input {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--m-primary);
}

.m-model__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-model__name {
  font-weight: 600;
}

.m-model__languages {
  font-size: var(--m-font-size-sm);
}
</style>
