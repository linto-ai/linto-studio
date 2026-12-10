<template>
  <div class="m-dictionaries-field">
    <span class="m-dictionaries-field__label">{{
      $t("mobile.settings.dictionaries")
    }}</span>
    <ToggleRow
      v-for="dictionary in dictionaries"
      :key="dictionary._id"
      :value="value.includes(dictionary._id)"
      :label="dictionary.name"
      :hint="dictionary.description"
      @input="toggle(dictionary._id)" />
    <p class="m-muted">{{ $t("mobile.settings.dictionaries_help") }}</p>
  </div>
</template>

<script>
import ToggleRow from "@/mobile/components/ToggleRow.vue"

// The dictionaries whose words the transcription must favour, among the
// organization's ones. v-model: the chosen dictionary ids.
export default {
  name: "HotwordDictionariesField",
  components: { ToggleRow },
  props: {
    value: { type: Array, required: true },
    dictionaries: { type: Array, required: true },
  },
  methods: {
    toggle(id) {
      if (this.value.includes(id)) {
        this.$emit(
          "input",
          this.value.filter((item) => item !== id),
        )
      } else {
        this.$emit("input", [...this.value, id])
      }
    },
  },
}
</script>

<style scoped>
.m-dictionaries-field {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
}

.m-dictionaries-field__label {
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

.m-dictionaries-field p {
  margin: 0;
  font-size: var(--m-font-size-sm);
}
</style>
