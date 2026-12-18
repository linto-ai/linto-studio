<template>
  <div class="hotword-dictionaries">
    <div class="hotword-dictionaries__layout">
      <nav
        class="hotword-dictionaries__nav flex col gap-small"
        :aria-label="$t('hotword_dictionaries.title')">
        <ul v-if="dictionaries.length > 0" class="hotword-dictionaries__list">
          <li v-for="dictionary in dictionaries" :key="dictionary._id">
            <button
              type="button"
              class="custom hotword-dictionaries__item"
              :aria-current="dictionary._id === shownDictionary._id"
              @click="open(dictionary._id)">
              <span class="flex1">{{ dictionary.name }}</span>
              <span class="hotword-dictionaries__count">{{
                dictionary.words.length
              }}</span>
            </button>
          </li>
        </ul>
        <Button
          v-if="!readOnly"
          ref="createButton"
          type="button"
          icon="plus"
          variant="transparent"
          class="hotword-dictionaries__create"
          :label="$t('hotword_dictionaries.create_title')"
          @click="startCreation" />
      </nav>

      <HotwordDictionary
        v-if="shownDictionary"
        ref="panel"
        :key="shownDictionary._id"
        class="hotword-dictionaries__panel"
        :dictionary="shownDictionary"
        :readOnly="readOnly"
        :nameError="nameError"
        @update:nameError="$emit('update:nameError', $event)"
        @rename="rename"
        @cancel-rename="cancelCreation"
        @delete="$emit('delete', shownDictionary._id)"
        @add-words="
          $emit('add-words', { id: shownDictionary._id, words: $event })
        "
        @remove-word="
          $emit('remove-word', { id: shownDictionary._id, word: $event })
        " />
      <p v-else class="hotword-dictionaries__empty field-hint">
        {{
          readOnly
            ? $t("hotword_dictionaries.empty_read_only")
            : $t("hotword_dictionaries.empty")
        }}
      </p>
    </div>
  </div>
</template>

<script>
import HotwordDictionary from "@/components/HotwordDictionary.vue"

const DRAFT_DICTIONARY = { _id: null, name: "", words: [] }

// Dictionaries of hotwords, one open at a time. v-model: id of the open one,
// the first by default. Changes nothing itself: it emits "create" (name),
// "rename" ({ id, name }), "delete" (id), "add-words" ({ id, words }) and
// "remove-word" ({ id, word }); the parent gives back the updated list, and
// opens the dictionary it created.
export default {
  name: "HotwordDictionaries",
  components: { HotwordDictionary },
  props: {
    dictionaries: { type: Array, required: true },
    value: { type: String, default: null },
    readOnly: { type: Boolean, default: false },
    // Why the parent refused a name, reset with .sync
    nameError: { type: String, default: null },
  },
  data() {
    return { isCreating: false }
  },
  computed: {
    shownDictionary() {
      if (this.isCreating) return DRAFT_DICTIONARY
      return (
        this.dictionaries.find(({ _id }) => _id === this.value) ??
        this.dictionaries[0] ??
        null
      )
    },
  },
  watch: {
    // The parent opened the dictionary it created: its words come next
    async value() {
      if (!this.isCreating) return
      this.isCreating = false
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
      this.$emit("input", id)
    },
    startCreation() {
      this.isCreating = true
    },
    rename(name) {
      if (this.isCreating) {
        this.$emit("create", name)
      } else {
        this.$emit("rename", { id: this.shownDictionary._id, name })
      }
    },
    cancelCreation() {
      if (!this.isCreating) return
      this.isCreating = false
      this.$refs.createButton.$el.focus()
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

.hotword-dictionaries__layout {
  display: grid;
  grid-template-columns: 16rem minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  height: 100%;
}

.hotword-dictionaries__nav {
  box-sizing: border-box;
  min-height: 0;
  padding: var(--small-gap);
  background-color: var(--primary-soft);
}

.hotword-dictionaries__panel {
  min-height: 0;
}

.hotword-dictionaries__empty {
  margin: 0;
  padding: var(--medium-gap);
}

.hotword-dictionaries__list {
  min-height: 0;
  overflow-y: auto;
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    margin: 0;
    padding: 0;
  }
}

.hotword-dictionaries__item {
  width: 100%;
  gap: var(--small-gap);
  padding: 0.75rem;
  border-color: transparent;
  background-color: transparent;
  color: var(--text-primary);
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;

  &:hover {
    border-color: var(--neutral-20);
  }

  &[aria-current="true"] {
    border-color: var(--neutral-20);
    background-color: var(--background-primary);
    color: var(--primary-color);
    font-weight: 600;
  }
}

.hotword-dictionaries__count {
  color: var(--text-secondary);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

.hotword-dictionaries__create {
  --btn-text: var(--primary-color);
  flex-shrink: 0;
  align-self: flex-start;
}

// Too narrow for two columns: one above the other, scrolling as a whole
@container hotword-dictionaries (width < 40rem) {
  .hotword-dictionaries__layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    height: auto;
  }
}
</style>
