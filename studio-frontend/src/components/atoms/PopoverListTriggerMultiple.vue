<template>
  <!-- What opens and closes a multi-selection: the click on the whole field
       reaches the popover, the chips and the clear button only remove. -->
  <div
    class="popover-list-trigger-multiple flex align-center"
    :class="{
      'popover-list-trigger-multiple--disabled': disabled,
      'popover-list-trigger-multiple--full-width': fullWidth,
    }">
    <div
      class="popover-list-trigger-multiple__values flex1 flex align-center gap-tiny"
      @focusout="scrollValuesToStart">
      <span
        v-if="items.length === 0"
        class="popover-list-trigger-multiple__placeholder text-cut">
        {{ placeholder }}
      </span>
      <template v-for="item in items">
        <span
          v-if="item.exclusive"
          :key="item.id"
          class="popover-list-trigger-multiple__text text-cut">
          {{ item.name }}
        </span>
        <Chip
          v-else
          :key="item.id"
          class="popover-list-trigger-multiple__chip"
          soft
          :removable="removable && !item.locked"
          :value="item.name"
          :title="item.name"
          :removeLabel="$t('popover_list.remove_item', { name: item.name })"
          :disabled="disabled"
          @remove="removeItem(item)" />
      </template>
    </div>
    <button
      v-if="removable && hasRemovableItems && !disabled"
      class="popover-list-trigger-multiple__clear custom flex align-center"
      type="button"
      :aria-label="$t('popover_list.remove_all')"
      :title="$t('popover_list.remove_all')"
      @click.stop="clear">
      <PhIcon name="x" size="xs" />
    </button>
    <button
      ref="toggle"
      v-bind="ariaProps"
      class="popover-list-trigger-multiple__toggle custom flex align-center gap-small"
      type="button"
      :aria-label="label"
      :disabled="disabled">
      <CountBadge
        v-if="items.length > 1"
        class="popover-list-trigger-multiple__count">
        {{ items.length }}
      </CountBadge>
      <PhIcon :name="open ? 'caret-up' : 'caret-down'" size="xs" />
    </button>
  </div>
</template>
<script>
import Chip from "./Chip.vue"
import CountBadge from "./CountBadge.vue"

// The component holds the markup; each app brings its own stylesheet for it
// (classic app: style/components/popover-list-trigger-multiple.scss, mobile
// app: mobile/style/popover-list-trigger-multiple.css). What a stylesheet
// styles is this contract, every class prefixed by
// .popover-list-trigger-multiple:
// - root, with --disabled and --full-width
// - __values: the row of chips (__chip) or of a text (__text), or
//   __placeholder when nothing is selected
// - __clear: the button removing them all
// - __toggle: the button opening the list, holding the __count badge
export default {
  name: "PopoverListTriggerMultiple",
  components: { Chip, CountBadge },
  props: {
    // The selected items, see PopoverList
    items: { type: Array, required: true },
    // Shown when nothing is selected
    placeholder: { type: String, default: null },
    // Accessible name of the button
    label: { type: String, default: null },
    open: { type: Boolean, default: false },
    // What the button needs to be announced as opening the list
    ariaProps: { type: Object, required: true },
    disabled: { type: Boolean, default: false },
    // Takes the width of the container rather than the one of an input
    fullWidth: { type: Boolean, default: false },
    // false: the chips only show the selection, changed in the list itself
    // (a cross too small to touch on a phone)
    removable: { type: Boolean, default: true },
  },
  computed: {
    // The same items as the chips: an exclusive or locked one can't be
    // removed.
    hasRemovableItems() {
      return this.items.some((item) => !item.exclusive && !item.locked)
    },
  },
  methods: {
    // The focused button goes away with its chip.
    removeItem(item) {
      this.$emit("remove", item)
      this.$refs.toggle.focus()
    },
    // The focused button goes away with the chips.
    clear() {
      this.$emit("clear")
      this.$refs.toggle.focus()
    },
    // Reaching a cut chip by keyboard scrolls the row, which has no scrollbar.
    scrollValuesToStart(event) {
      event.currentTarget.scrollLeft = 0
    },
  },
}
</script>
