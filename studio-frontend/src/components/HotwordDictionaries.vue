<template>
  <div
    class="hotword-dictionaries"
    :class="{ 'hotword-dictionaries--empty': dictionaries.length === 0 }">
    <template v-if="dictionaries.length === 0">
      <p v-if="readOnly" class="hotword-dictionaries__none field-hint">
        {{ $t("hotword_dictionaries.empty_read_only") }}
      </p>
      <HotwordDictionariesEmpty
        v-else
        :nameError="nameError"
        :isSavingName="isSavingName"
        @update:nameError="$emit('update:nameError', $event)"
        @create="create" />
    </template>
    <div v-else class="hotword-dictionaries__layout flex">
      <HotwordDictionariesNav
        class="hotword-dictionaries__nav"
        :value="shownDictionary._id"
        :dictionaries="dictionaries"
        :readOnly="readOnly"
        :isCreating="isCreating"
        :labelIdPrefix="labelIdPrefix"
        :nameError="nameError"
        :isSavingName="isSavingName"
        @update:nameError="$emit('update:nameError', $event)"
        @input="open"
        @start-creation="isCreating = true"
        @cancel-creation="isCreating = false"
        @create="create"
        @rename="$emit('rename', $event)"
        @set-favorite="$emit('set-favorite', $event)"
        @delete="$emit('delete', $event)" />

      <HotwordDictionary
        ref="panel"
        :key="shownDictionary._id"
        class="flex1"
        :dictionary="shownDictionary"
        :readOnly="readOnly"
        :labelId="panelLabelId"
        @add-words="
          $emit('add-words', { id: shownDictionary._id, words: $event })
        "
        @remove-word="
          $emit('remove-word', { id: shownDictionary._id, word: $event })
        " />
    </div>
  </div>
</template>

<script>
import HotwordDictionariesEmpty from "@/components/HotwordDictionariesEmpty.vue"
import HotwordDictionariesNav from "@/components/HotwordDictionariesNav.vue"
import HotwordDictionary from "@/components/HotwordDictionary.vue"
import { generateId } from "@/tools/generateId.js"

const DRAFT_DICTIONARY = { _id: null, name: "", words: [] }

// Dictionaries of hotwords, one open at a time. v-model: id of the open one,
// the first by default. Changes nothing itself: it emits "create" (name),
// "rename" ({ id, name }), "set-favorite" ({ id, favorite }), "delete" (id),
// "add-words" ({ id, words }) and "remove-word" ({ id, word }); the parent
// gives back the updated list, and opens the dictionary it created.
export default {
  name: "HotwordDictionaries",
  components: {
    HotwordDictionariesEmpty,
    HotwordDictionariesNav,
    HotwordDictionary,
  },
  props: {
    dictionaries: { type: Array, required: true },
    value: { type: String, default: null },
    readOnly: { type: Boolean, default: false },
    // Why the parent refused a name, reset with .sync
    nameError: { type: String, default: null },
    isSavingName: { type: Boolean, default: false },
  },
  data() {
    return {
      // The list shows a field naming a new dictionary
      isCreating: false,
      // A name was sent: the dictionary the parent opens next is the new one
      isWaitingForCreated: false,
      labelIdPrefix: `${generateId()}-`,
    }
  },
  computed: {
    shownDictionary() {
      if (this.isCreating) return DRAFT_DICTIONARY
      return (
        this.dictionaries.find(({ _id }) => _id === this.value) ??
        this.dictionaries[0]
      )
    },
    // The name in the list labels the open dictionary
    panelLabelId() {
      const id = this.shownDictionary._id
      return id ? this.labelIdPrefix + id : null
    },
  },
  watch: {
    // The parent opened the dictionary it created: its words come next
    async value() {
      if (!this.isWaitingForCreated) return
      this.isCreating = false
      this.isWaitingForCreated = false
      await this.$nextTick()
      this.$refs.panel?.focusWords()
      this.$el
        .querySelector("[aria-current='true']")
        ?.scrollIntoView({ block: "nearest" })
    },
  },
  methods: {
    open(id) {
      this.isCreating = false
      this.isWaitingForCreated = false
      this.$emit("input", id)
    },
    create(name) {
      this.isWaitingForCreated = true
      this.$emit("create", name)
    },
    // For the parent, once the dictionary holding the focus is deleted. Without
    // any left, the field creating one
    focusOpenDictionary() {
      const item = this.$el.querySelector("[aria-current='true']")
      const target = item ?? this.$el.querySelector("input")
      target.focus()
    },
  },
}
</script>

<style lang="scss" scoped>
// Fills the height its parent gives: the dictionaries and the words scroll,
// each on its own
.hotword-dictionaries {
  container: hotword-dictionaries / inline-size;
  height: 100%;
  overflow-y: auto;
  background-color: var(--background-primary);
}

.hotword-dictionaries--empty {
  height: auto;
}

.hotword-dictionaries__layout {
  height: 100%;
}

.hotword-dictionaries__nav {
  flex-shrink: 0;
  width: 16rem;
}

.hotword-dictionaries__none {
  margin: 0;
  padding: var(--medium-gap);
}

// Too narrow for two columns: one above the other, scrolling as a whole
@container hotword-dictionaries (width < 40rem) {
  .hotword-dictionaries__layout {
    flex-direction: column;
    height: auto;
  }

  .hotword-dictionaries__nav {
    width: auto;
  }
}
</style>
