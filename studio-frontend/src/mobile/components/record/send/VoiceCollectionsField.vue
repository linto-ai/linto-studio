<template>
  <div class="m-voices-field">
    <span class="m-voices-field__label">{{
      $t("mobile.settings.voices")
    }}</span>
    <p v-if="collections.length === 0" class="m-muted">
      {{ $t("mobile.settings.voices_empty") }}
    </p>
    <ul v-else class="m-voices-field__list">
      <VoiceCollectionRow
        v-for="collection in collections"
        :key="collection._id"
        :collection="collection"
        :selected="value.includes(collection._id)"
        :voices="voicesByCollection[collection._id] || []"
        :loaded="collection._id in voicesByCollection"
        @toggle="toggle(collection._id)"
        @load-voices="loadVoices(collection)" />
    </ul>
    <p class="m-muted">{{ $t("mobile.settings.voices_help") }}</p>
  </div>
</template>

<script>
import VoiceCollectionRow from "@/mobile/components/record/VoiceCollectionRow.vue"
import { loadCollectionVoices } from "@/mobile/services/voices/loadCollectionVoices.js"

// The enrolled voices to recognize: the organization's voice collections,
// each unfolding the names it holds. v-model: the chosen collection ids.
export default {
  name: "VoiceCollectionsField",
  components: { VoiceCollectionRow },
  props: {
    value: { type: Array, required: true },
    collections: { type: Array, required: true },
    organizationId: { type: String, required: true },
  },
  data() {
    return { voicesByCollection: {} }
  },
  watch: {
    // Another organization's collections: the names read are not theirs.
    organizationId() {
      this.voicesByCollection = {}
    },
  },
  methods: {
    toggle(id) {
      this.$emit(
        "input",
        this.value.includes(id)
          ? this.value.filter((item) => item !== id)
          : [...this.value, id],
      )
    },
    async loadVoices(collection) {
      const voices = await loadCollectionVoices(this.organizationId, collection)
      this.voicesByCollection = {
        ...this.voicesByCollection,
        [collection._id]: voices,
      }
    },
  },
}
</script>

<style scoped>
.m-voices-field {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
}

.m-voices-field__label {
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

.m-voices-field__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-radius: var(--m-radius);
  overflow: hidden;
  background: var(--m-surface-muted);
}

.m-voices-field p {
  margin: 0;
  font-size: var(--m-font-size-sm);
}
</style>
