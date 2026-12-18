<template>
  <article class="hotword-dictionary flex col">
    <header
      class="hotword-dictionary__header flex col gap-medium"
      :class="{ 'hotword-dictionary__header--editable': !readOnly }">
      <h3 v-if="readOnly" class="hotword-dictionary__title">
        {{ dictionary.name }}
      </h3>

      <template v-else>
        <FormInput
          ref="nameInput"
          :key="nameFieldKey"
          :field="nameField"
          :value="dictionary.name"
          :save="submitName"
          :focus="focusName"
          :confirmWithoutChange="isDraft"
          inputFullWidth
          withConfirmation
          @input.native="resetNameError"
          @on-cancel="cancelName">
          <template v-if="!isDraft" #content-after-input>
            <Button
              type="button"
              icon="trash"
              variant="secondary"
              intent="destructive"
              :label="$t('hotword_dictionaries.delete_title')"
              @click="$emit('delete')" />
          </template>
        </FormInput>

        <form @submit.prevent="addWords">
          <FormInput
            ref="wordsInput"
            v-model="text"
            :field="wordsField"
            :disabled="isDraft"
            inputFullWidth>
            <template #content-after-input>
              <Button
                type="submit"
                icon="plus"
                variant="primary"
                :disabled="!canAdd"
                :label="$t('hotword_dictionaries.add_words')" />
            </template>
            <template #content-bottom-input>
              <TemporaryMessage v-model="addedMessage" />
            </template>
          </FormInput>
        </form>
      </template>
    </header>

    <section class="hotword-dictionary__words">
      <p v-if="isDraft" class="field-hint hotword-dictionary__hint">
        {{ $t("hotword_dictionaries.unnamed") }}
      </p>
      <HotwordList
        v-else
        :words="shownWords"
        :removedWords="shownRemovedWords"
        :readOnly="readOnly"
        @remove="$emit('remove-word', $event)"
        @restore="$emit('add-words', [$event])" />
    </section>
  </article>
</template>

<script>
import EMPTY_FIELD from "@/const/emptyField"
import { MAX_DICTIONARY_NAME_LENGTH } from "@/const/hotwords.js"
import TemporaryMessage from "@/components/atoms/TemporaryMessage.vue"
import FormInput from "@/components/molecules/FormInput.vue"
import HotwordList from "@/components/HotwordList.vue"
import { testHotwords } from "@/tools/fields/testHotwords.js"
import { computeRemovedWords } from "@/tools/hotwords/computeRemovedWords.js"
import { filterWordsByText } from "@/tools/hotwords/filterWordsByText.js"
import { parseHotwords } from "@/tools/parseHotwords.js"

// One dictionary of hotwords. Changes nothing itself: it emits "rename" (name),
// "cancel-rename", "delete", "add-words" (words) and "remove-word" (word), and
// waits for the updated dictionary. Without _id the dictionary is not created
// yet: it takes a name before any word.
export default {
  name: "HotwordDictionary",
  components: { FormInput, HotwordList, TemporaryMessage },
  props: {
    // { _id, name, words }
    dictionary: { type: Object, required: true },
    readOnly: { type: Boolean, default: false },
    // Why the parent refused the name, reset here with .sync
    nameError: { type: String, default: null },
  },
  data() {
    return {
      // Filters the list, and holds the words to add
      text: "",
      addedMessage: "",
      // Removed since the dictionary is open: still shown, to be restored
      removedWords: [],
      isNameMissing: false,
      // Changed to start the field again from the name of the dictionary
      nameFieldKey: 0,
      focusName: !this.dictionary._id,
    }
  },
  computed: {
    isDraft() {
      return !this.dictionary._id
    },
    nameField() {
      return {
        ...EMPTY_FIELD,
        label: this.$t("hotword_dictionaries.name"),
        placeholder: this.$t("hotword_dictionaries.name_placeholder"),
        error: this.isNameMissing ? this.$t("error.required") : this.nameError,
        customParams: { maxlength: MAX_DICTIONARY_NAME_LENGTH },
      }
    },
    wordsField() {
      const field = {
        ...EMPTY_FIELD,
        value: this.text,
        label: this.$t("hotword_dictionaries.add_or_search"),
        placeholder: this.$t("hotword_dictionaries.word_placeholder"),
      }
      testHotwords(field, this.$t.bind(this))
      return field
    },
    newWords() {
      const knownWords = new Set(
        this.dictionary.words.map((word) => word.toLowerCase()),
      )
      return parseHotwords(this.text).filter(
        (word) => !knownWords.has(word.toLowerCase()),
      )
    },
    canAdd() {
      return !this.isDraft && this.wordsField.valid && this.newWords.length > 0
    },
    shownWords() {
      return filterWordsByText(this.dictionary.words, this.text)
    },
    shownRemovedWords() {
      return filterWordsByText(this.removedWords, this.text)
    },
  },
  watch: {
    "dictionary.name"() {
      this.restartNameField()
    },
    // Changes are told once done, in case the request fails
    "dictionary.words"(words, previousWords) {
      const addedWords = words.filter((word) => !previousWords.includes(word))
      if (addedWords.length > 0) this.confirmAddition(addedWords)
      this.removedWords = computeRemovedWords(
        this.removedWords,
        previousWords,
        words,
      )
    },
  },
  created() {
    // An error left by the dictionary shown before
    this.resetNameError()
  },
  methods: {
    // Never confirms the field itself: the new name of the dictionary does
    submitName(value) {
      const name = value.trim()
      if (name === "") {
        this.isNameMissing = true
      } else if (name === this.dictionary.name) {
        this.restartNameField()
      } else {
        this.$emit("rename", name)
      }
      return false
    },
    cancelName() {
      this.resetNameError()
      this.$emit("cancel-rename")
    },
    restartNameField() {
      const field = this.$refs.nameInput?.$el
      this.focusName = !!field?.contains(document.activeElement)
      this.nameFieldKey += 1
    },
    resetNameError() {
      this.isNameMissing = false
      if (this.nameError) this.$emit("update:nameError", null)
    },
    addWords() {
      if (!this.canAdd) return
      // The button is disabled once the words are in: it would lose the focus
      this.focusWords()
      this.$emit("add-words", this.newWords)
    },
    confirmAddition(addedWords) {
      const typedWords = parseHotwords(this.text)
      // A word restored from the list shows it by itself
      const wordsToTell = addedWords.filter(
        (word) =>
          !this.removedWords.includes(word) || typedWords.includes(word),
      )
      if (wordsToTell.length > 0) {
        this.addedMessage = this.$tc(
          "hotword_dictionaries.words_added",
          wordsToTell.length,
          { word: wordsToTell[0] },
        )
      }
      if (this.newWords.length === 0) this.text = ""
    },
    focusWords() {
      this.$refs.wordsInput.$refs.input.focus()
    },
  },
}
</script>

<style lang="scss" scoped>
.hotword-dictionary {
  overflow-wrap: anywhere;
}

.hotword-dictionary__title {
  font-size: var(--text-lg);
  font-weight: 600;
}

.hotword-dictionary__header {
  padding: var(--medium-gap);
  border-bottom: 1px solid var(--neutral-20);

  &--editable {
    padding-bottom: var(--small-gap);
  }
}

// Holds its own padding, so that the words scroll right up to the header
.hotword-dictionary__words {
  flex: 1;
  min-height: 0;
  padding: var(--medium-gap);
  overflow-y: auto;
}

.hotword-dictionary__hint {
  margin: 0;
}
</style>
