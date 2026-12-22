<template>
  <nav
    class="hotword-dictionaries-nav flex col gap-small"
    :aria-label="$t('hotword_dictionaries.title')">
    <ul class="hotword-dictionaries-nav__list">
      <li v-for="dictionary in dictionaries" :key="dictionary._id">
        <HotwordDictionaryNameField
          v-if="dictionary._id === renaming?.id"
          :name="dictionary.name"
          :label="$t('hotword_dictionaries.name')"
          :nameError="nameError"
          :isSavingName="isSavingName"
          @update:nameError="$emit('update:nameError', $event)"
          @submit="$emit('rename', { id: dictionary._id, name: $event })"
          @cancel="stopRenaming" />
        <HotwordDictionariesNavItem
          v-else
          :dictionary="dictionary"
          :isOpen="dictionary._id === value"
          :withActions="!readOnly"
          :labelId="labelIdPrefix + dictionary._id"
          @open="open(dictionary._id)"
          @rename="startRenaming(dictionary)"
          @set-favorite="
            $emit('set-favorite', { id: dictionary._id, favorite: $event })
          "
          @delete="$emit('delete', dictionary._id)" />
      </li>
      <li v-if="isCreating">
        <HotwordDictionaryNameField
          :label="$t('hotword_dictionaries.new_name')"
          :nameError="nameError"
          :isSavingName="isSavingName"
          @update:nameError="$emit('update:nameError', $event)"
          @submit="$emit('create', $event)"
          @cancel="cancelCreation" />
      </li>
    </ul>
    <Button
      v-if="!readOnly && !isCreating"
      ref="createButton"
      type="button"
      icon="plus"
      variant="transparent"
      class="hotword-dictionaries-nav__create"
      :label="$t('hotword_dictionaries.create_title')"
      @click="startCreation" />
  </nav>
</template>

<script>
import HotwordDictionariesNavItem from "@/components/HotwordDictionariesNavItem.vue"
import HotwordDictionaryNameField from "@/components/HotwordDictionaryNameField.vue"

// The list of dictionaries, where they are opened, created, renamed and
// deleted. v-model: id of the open one, null while one is created. Changes
// nothing itself: it emits "create" (name), "rename" ({ id, name }), "delete"
// (id), "set-favorite" ({ id, favorite }), "start-creation" and
// "cancel-creation".
export default {
  name: "HotwordDictionariesNav",
  components: { HotwordDictionariesNavItem, HotwordDictionaryNameField },
  props: {
    dictionaries: { type: Array, required: true },
    value: { type: String, default: null },
    readOnly: { type: Boolean, default: false },
    isCreating: { type: Boolean, default: false },
    // Prefix of the ids of the names, which label the open dictionary
    labelIdPrefix: { type: String, required: true },
    // Why the parent refused a name, reset with .sync
    nameError: { type: String, default: null },
    isSavingName: { type: Boolean, default: false },
  },
  data() {
    // { id, name } of the dictionary renamed, with its name when the field
    // opened
    return { renaming: null }
  },
  computed: {
    // Saved, or deleted meanwhile: the field has nothing left to wait for
    isRenamingOver() {
      if (!this.renaming) return false
      const { id, name } = this.renaming
      const dictionary = this.dictionaries.find(({ _id }) => _id === id)
      return dictionary?.name !== name
    },
  },
  watch: {
    isRenamingOver(isOver) {
      if (isOver) this.stopRenaming()
    },
  },
  methods: {
    open(id) {
      this.renaming = null
      this.$emit("input", id)
    },
    startRenaming({ _id, name }) {
      if (this.isCreating) this.$emit("cancel-creation")
      this.renaming = { id: _id, name }
    },
    startCreation() {
      this.renaming = null
      this.$emit("start-creation")
    },
    async cancelCreation() {
      this.$emit("cancel-creation")
      await this.$nextTick()
      this.focusUnlessElsewhere(this.$refs.createButton?.$el)
    },
    async stopRenaming() {
      const { id } = this.renaming
      this.renaming = null
      await this.$nextTick()
      const name = document.getElementById(this.labelIdPrefix + id)
      const item = name?.closest("button")
      this.focusUnlessElsewhere(
        item ?? this.$el.querySelector("[aria-current='true']"),
      )
    },
    // A field closing drops the focus, unless the user left it for another
    // element: that one keeps it
    focusUnlessElsewhere(element) {
      const active = document.activeElement
      if (active && active !== document.body) return
      element?.focus()
    },
  },
}
</script>

<style lang="scss" scoped>
.hotword-dictionaries-nav {
  box-sizing: border-box;
  padding: var(--small-gap);
  background-color: var(--primary-soft);
}

.hotword-dictionaries-nav__list {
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

.hotword-dictionaries-nav__create {
  --btn-text: var(--primary-color);
  flex-shrink: 0;
  align-self: flex-start;
}
</style>
