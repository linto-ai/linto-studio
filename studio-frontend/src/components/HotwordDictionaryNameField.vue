<template>
  <FormInput
    ref="field"
    class="hotword-dictionary-name-field"
    :field="field"
    :value="name"
    :save="submit"
    focus
    confirmWithoutChange
    withConfirmation
    inputFullWidth
    @input.native="onTyping"
    @focusout.native="cancelIfLeftUnchanged"
    @on-cancel="cancel" />
</template>

<script>
import EMPTY_FIELD from "@/const/emptyField"
import { MAX_DICTIONARY_NAME_LENGTH } from "@/const/hotwords.js"
import FormInput from "@/components/molecules/FormInput.vue"

// Field naming a dictionary in the list, opened to create or rename one.
// Changes nothing itself: it emits "submit" (name), or "cancel" when the user
// gives up or keeps the name. The parent closes it once the name is saved.
export default {
  name: "HotwordDictionaryNameField",
  components: { FormInput },
  props: {
    // Current name, empty for a dictionary to create
    name: { type: String, default: "" },
    // Read out in place of a visible label
    label: { type: String, required: true },
    // Why the parent refused the name, reset here with .sync
    nameError: { type: String, default: null },
    // A name is on its way to the server: the field waits for the answer
    isSavingName: { type: Boolean, default: false },
  },
  data() {
    return {
      text: this.name,
      isNameMissing: false,
      // The error may be about a name submitted from another field
      hasSubmitted: false,
    }
  },
  computed: {
    field() {
      return {
        ...EMPTY_FIELD,
        placeholder: this.$t("hotword_dictionaries.name_placeholder"),
        error: this.shownError,
        customParams: {
          maxlength: MAX_DICTIONARY_NAME_LENGTH,
          "aria-label": this.label,
        },
      }
    },
    shownError() {
      if (this.isNameMissing) return this.$t("error.required")
      return this.hasSubmitted ? this.nameError : null
    },
  },
  created() {
    this.resetError()
  },
  methods: {
    // Never confirms the field itself: the parent closes it once saved
    async submit(value) {
      const name = value.trim()
      if (name === "") {
        this.isNameMissing = true
      } else if (name === this.name) {
        this.$emit("cancel")
      } else {
        await this.waitForSavedName()
        this.hasSubmitted = true
        this.$emit("submit", name)
        await this.waitForSavedName()
      }
      return false
    },
    async waitForSavedName() {
      // For the parent to pass its state down
      await this.$nextTick()
      if (!this.isSavingName) return
      await new Promise((resolve) => {
        const stopWatching = this.$watch("isSavingName", () => {
          stopWatching()
          resolve()
        })
      })
    },
    onTyping(event) {
      this.text = event.target.value
      this.resetError()
    },
    // Leaving the field without typing anything gives up; a typed name stays
    // to be confirmed
    cancelIfLeftUnchanged(event) {
      if (this.$el.contains(event.relatedTarget)) return
      if (this.isSavingName || this.text !== this.name) return
      this.cancel()
    },
    cancel() {
      this.resetError()
      this.$emit("cancel")
    },
    resetError() {
      this.isNameMissing = false
      if (this.nameError) this.$emit("update:nameError", null)
    },
  },
}
</script>
