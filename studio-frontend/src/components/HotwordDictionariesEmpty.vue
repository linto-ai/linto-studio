<template>
  <form
    class="hotword-dictionaries-empty flex col align-center gap-medium"
    @submit.prevent="submit">
    <img
      class="hotword-dictionaries-empty__illustration"
      src="/img/typewriter_illustration.svg"
      alt="" />
    <div class="flex col gap-small">
      <h3 class="hotword-dictionaries-empty__title">
        {{ $t("hotword_dictionaries.empty") }}
      </h3>
      <p class="hotword-dictionaries-empty__help">
        {{ $t("hotword_dictionaries.empty_help") }}
      </p>
    </div>
    <FormInput
      v-model="name"
      class="hotword-dictionaries-empty__field"
      :field="field"
      inputFullWidth
      @input="resetError">
      <template #content-after-input>
        <Button
          type="submit"
          icon="plus"
          variant="primary"
          :loading="isSavingName"
          :label="$t('hotword_dictionaries.create')" />
      </template>
    </FormInput>
  </form>
</template>

<script>
import EMPTY_FIELD from "@/const/emptyField"
import { MAX_DICTIONARY_NAME_LENGTH } from "@/const/hotwords.js"
import FormInput from "@/components/molecules/FormInput.vue"

// Shown in place of the dictionaries when there is none: emits "create" with
// the name of the first one.
export default {
  name: "HotwordDictionariesEmpty",
  components: { FormInput },
  props: {
    // Why the parent refused the name, reset here with .sync
    nameError: { type: String, default: null },
    isSavingName: { type: Boolean, default: false },
  },
  data() {
    return { name: "", isNameMissing: false }
  },
  computed: {
    field() {
      return {
        ...EMPTY_FIELD,
        label: this.$t("hotword_dictionaries.first_name"),
        placeholder: this.$t("hotword_dictionaries.name_placeholder"),
        error: this.isNameMissing ? this.$t("error.required") : this.nameError,
        customParams: { maxlength: MAX_DICTIONARY_NAME_LENGTH },
      }
    },
  },
  methods: {
    submit() {
      if (this.isSavingName) return
      const name = this.name.trim()
      this.isNameMissing = name === ""
      if (!this.isNameMissing) this.$emit("create", name)
    },
    resetError() {
      this.isNameMissing = false
      if (this.nameError) this.$emit("update:nameError", null)
    },
  },
}
</script>

<style lang="scss" scoped>
.hotword-dictionaries-empty {
  padding: var(--large-gap) var(--medium-gap);
  text-align: center;
}

.hotword-dictionaries-empty__illustration {
  width: 10rem;
}

.hotword-dictionaries-empty__title {
  font-size: var(--text-lg);
  font-weight: 600;
}

.hotword-dictionaries-empty__help {
  max-width: 28rem;
  margin: 0;
  color: var(--text-secondary);
}

.hotword-dictionaries-empty__field {
  max-width: 28rem;
  text-align: left;
}
</style>
