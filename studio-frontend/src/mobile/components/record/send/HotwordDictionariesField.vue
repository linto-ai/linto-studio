<template>
  <SelectField
    v-if="items.length > 0"
    multiple
    cropDescriptions
    :label="$t('mobile.settings.dictionaries')"
    :items="items"
    :value="value"
    :placeholder="$t('mobile.settings.dictionaries_none')"
    @input="$emit('input', $event)" />
</template>

<script>
import SelectField from "@/mobile/components/SelectField.vue"
import { computeDictionaryItems } from "@/tools/hotwords/computeDictionaryItems.js"

// The dictionaries whose words the transcription must favour, among the
// organization's ones: nothing to choose when none holds a word. v-model:
// the chosen dictionary ids.
export default {
  name: "HotwordDictionariesField",
  components: { SelectField },
  props: {
    value: { type: Array, required: true },
    dictionaries: { type: Array, required: true },
  },
  computed: {
    items() {
      return computeDictionaryItems(this.dictionaries)
    },
  },
}
</script>
