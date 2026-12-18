<template>
  <div class="hotword-list__groups">
    <section
      v-for="group in groups"
      :key="group.initial"
      class="hotword-list__group">
      <h4 class="field-label hotword-list__initial">{{ group.initial }}</h4>
      <ul class="hotword-list__words">
        <li
          v-for="word in group.words"
          :key="word"
          class="hotword-list__word flex align-center justify-between gap-small">
          <del v-if="isRemoved(word)" class="hotword-list__removed">{{
            word
          }}</del>
          <span v-else>{{ word }}</span>
          <!-- One button for both: it keeps the focus as the word changes -->
          <Button
            v-if="!readOnly"
            type="button"
            :icon="isRemoved(word) ? 'arrow-u-up-left' : 'x'"
            variant="transparent"
            size="xs"
            :aria-label="
              isRemoved(word)
                ? $t('cancel')
                : $t('hotword_dictionaries.remove_word', { word })
            "
            @click="$emit(isRemoved(word) ? 'restore' : 'remove', word)" />
        </li>
      </ul>
    </section>
  </div>
</template>

<script>
import { groupWordsByInitial } from "@/tools/hotwords/groupWordsByInitial.js"

// Words of a dictionary, in columns under their first letter. Unless readOnly,
// emits "remove" with a word, or "restore" with a removed one.
export default {
  name: "HotwordList",
  props: {
    words: { type: Array, required: true },
    // Kept in their place, struck through
    removedWords: { type: Array, default: () => [] },
    readOnly: { type: Boolean, default: false },
  },
  computed: {
    groups() {
      return groupWordsByInitial(
        [...this.words, ...this.removedWords],
        this.$i18n.locale,
      )
    },
  },
  methods: {
    isRemoved(word) {
      return this.removedWords.includes(word)
    },
  },
}
</script>

<style lang="scss" scoped>
// Read down a column, then the next one, like an index
.hotword-list__groups {
  columns: 3 11rem;
  column-gap: 1.5rem;
}

.hotword-list__group {
  break-inside: avoid;
  padding-bottom: var(--medium-gap);
}

.hotword-list__initial {
  box-sizing: border-box;
  padding: var(--small-gap);
  border-bottom: 1px solid var(--neutral-20);
  color: var(--primary-color);
}

.hotword-list__words {
  list-style: none;
  margin: 0;
  padding: var(--tiny-gap) 0 0;
}

.hotword-list__removed {
  color: var(--text-secondary);
}

.hotword-list__word {
  min-height: 2rem;
  margin: 0;
  padding: 0 var(--small-gap);
  overflow-wrap: anywhere;
}
</style>
