<template>
  <div class="hotword-dictionaries-nav-item flex align-center">
    <FavoriteStar
      v-if="withActions"
      class="hotword-dictionaries-nav-item__star"
      :value="isFavorite"
      :title="$t('hotword_dictionaries.favorite', { name: dictionary.name })"
      @input="$emit('set-favorite', $event)" />
    <button
      type="button"
      class="custom hotword-dictionaries-nav-item__button flex1"
      :aria-current="isOpen"
      @click="$emit('open')">
      <span :id="labelId" class="flex1">{{ dictionary.name }}</span>
      <span class="hotword-dictionaries-nav-item__count">{{
        dictionary.words.length
      }}</span>
    </button>
    <PopoverList
      v-if="withActions"
      :items="actions"
      closeOnItemClick
      @click="runAction">
      <template #trigger="{ ariaProps }">
        <Button
          type="button"
          variant="transparent"
          size="sm"
          icon="dots-three-outline-vertical"
          v-bind="ariaProps"
          :aria-label="
            $t('hotword_dictionaries.actions', { name: dictionary.name })
          " />
      </template>
    </PopoverList>
  </div>
</template>

<script>
import FavoriteStar from "@/components/atoms/FavoriteStar.vue"
import PopoverList from "@/components/atoms/PopoverList.vue"

// One dictionary in the list: opens it, and with actions, offers to rename it,
// delete it or make it the favorite. Emits "open", "rename", "delete" and
// "set-favorite" (boolean).
export default {
  name: "HotwordDictionariesNavItem",
  components: { FavoriteStar, PopoverList },
  props: {
    // { _id, name, words, favorite }
    dictionary: { type: Object, required: true },
    isOpen: { type: Boolean, default: false },
    withActions: { type: Boolean, default: false },
    // Id of the name, labelling the open dictionary
    labelId: { type: String, required: true },
  },
  computed: {
    // Dictionaries older than the favorite have no such field
    isFavorite() {
      return this.dictionary.favorite === true
    },
    actions() {
      return [
        {
          id: "rename",
          name: this.$t("hotword_dictionaries.rename"),
          icon: "pencil-simple",
        },
        {
          id: "delete",
          name: this.$t("hotword_dictionaries.delete_title"),
          icon: "trash",
          color: "tertiary",
        },
      ]
    },
  },
  methods: {
    runAction({ id }) {
      switch (id) {
        case "rename":
          this.$emit("rename")
          break
        case "delete":
          this.$emit("delete")
          break
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.hotword-dictionaries-nav-item {
  border: 1px solid transparent;
  border-radius: var(--border-radius-sm);

  &:hover {
    border-color: var(--neutral-20);
  }

  &:has([aria-current="true"]) {
    border-color: var(--neutral-20);
    background-color: var(--background-primary);
  }
}

.hotword-dictionaries-nav-item__star {
  flex-shrink: 0;
  margin-inline-start: var(--small-gap);
}

.hotword-dictionaries-nav-item__button {
  align-self: stretch;
  gap: var(--small-gap);
  padding: 0.75rem;
  border: none;
  background-color: transparent;
  color: var(--text-primary);
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;

  &[aria-current="true"] {
    color: var(--primary-color);
    font-weight: 600;
  }
}

.hotword-dictionaries-nav-item__count {
  color: var(--text-secondary);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
</style>
