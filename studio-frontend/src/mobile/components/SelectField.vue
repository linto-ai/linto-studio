<template>
  <div class="m-field">
    <span class="m-field__label">{{ label }}</span>
    <!-- The click on the whole field opens the list, as on desktop: the
         button inside is what a keyboard or a screen reader reaches -->
    <div @click="openSheet">
      <PopoverListTriggerMultiple
        class="m-field__control"
        fullWidth
        :removable="false"
        :items="shownItems"
        :placeholder="placeholder"
        :label="accessibleName"
        :open="isOpen"
        :ariaProps="ariaProps"
        :disabled="disabled" />
    </div>
    <BottomSheet v-model="isOpen" :title="label">
      <!-- The sheet sits in the page's form: Enter closes it rather than
           submitting that form -->
      <ul class="m-select-field__options" @keydown.enter.prevent="closeSheet">
        <li v-for="item in items" :key="item.id">
          <label class="m-select-field__option" @click="closeAfterTap">
            <input
              :type="multiple ? 'checkbox' : 'radio'"
              :name="multiple ? null : inputName"
              :checked="isChosen(item)"
              :disabled="isLocked(item)"
              :autofocus="!multiple && isChosen(item)"
              @change="choose(item.id)" />
            <span class="m-select-field__text">
              <span class="m-select-field__name">{{ item.name }}</span>
              <span
                v-if="item.description"
                class="m-muted m-select-field__description"
                :class="{ 'text-cut': cropDescriptions }">
                {{ item.description }}
              </span>
            </span>
            <span v-if="isLocked(item)" class="m-muted m-select-field__locked">
              {{ $t("popover_list.locked") }}
            </span>
          </label>
        </li>
      </ul>
      <template v-if="multiple" #footer>
        <Button
          variant="primary"
          block
          :label="$t('mobile.common.done')"
          @click="closeSheet" />
      </template>
    </BottomSheet>
  </div>
</template>

<script>
import PopoverListTriggerMultiple from "@/components/atoms/PopoverListTriggerMultiple.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import { generateId } from "@/tools/generateId.js"

// The mobile counterpart of PopoverList in selection mode, with the same
// props where they mean the same (items, value, multiple, placeholder,
// disabled, cropDescriptions): one list of items feeds both apps. The field
// shows the choice, the list opens in a bottom sheet. A choice applies at
// once; several show as chips and close with "Done", a single one shows as
// text and closes the sheet when tapped. v-model: the chosen ids, or the
// chosen id.
export default {
  name: "SelectField",
  components: { BottomSheet, PopoverListTriggerMultiple },
  props: {
    // Shown above the field, and as the title of the sheet
    label: { type: String, required: true },
    // { id, name, description?, locked? }, see PopoverList
    items: { type: Array, required: true },
    // Array with multiple, otherwise an id or null
    value: { type: [Array, String], default: null },
    multiple: { type: Boolean, default: false },
    // Shown in the field when nothing is chosen
    placeholder: { type: String, default: null },
    disabled: { type: Boolean, default: false },
    // Cuts each description to one line
    cropDescriptions: { type: Boolean, default: false },
  },
  data() {
    return { isOpen: false, inputName: generateId() }
  },
  computed: {
    // A single choice is shown as text: the trigger's exclusive item
    shownItems() {
      const chosen = this.items.filter(this.isChosen)
      return this.multiple
        ? chosen
        : chosen.map((item) => ({ ...item, exclusive: true }))
    },
    // The label, then what is chosen: the button reads as the whole field
    accessibleName() {
      const chosen = this.shownItems.map(({ name }) => name).join(", ")
      return `${this.label}, ${chosen || this.placeholder || ""}`
    },
    ariaProps() {
      return {
        "aria-haspopup": "dialog",
        "aria-expanded": String(this.isOpen),
      }
    },
  },
  methods: {
    // Always chosen, whatever the v-model
    isLocked(item) {
      return this.multiple && item.locked === true
    },
    isChosen(item) {
      if (this.isLocked(item)) return true
      return this.multiple
        ? this.value.includes(item.id)
        : this.value === item.id
    },
    openSheet() {
      if (!this.disabled) this.isOpen = true
    },
    closeSheet() {
      this.isOpen = false
    },
    // A single choice is made by a tap, even on the option already chosen.
    // The keyboard moves through the options with the arrows, which check
    // them as they go, and confirms with Enter: its clicks have no detail.
    closeAfterTap(event) {
      if (!this.multiple && event.detail > 0) this.closeSheet()
    },
    choose(id) {
      switch (true) {
        case !this.multiple:
          this.$emit("input", id)
          break
        case this.value.includes(id):
          this.$emit(
            "input",
            this.value.filter((item) => item !== id),
          )
          break
        default:
          this.$emit("input", [...this.value, id])
      }
    },
  },
}
</script>

<style scoped>
.m-select-field__options {
  margin: 0;
  padding: 0;
  list-style: none;
  border-radius: var(--m-radius);
  overflow: hidden;
  background: var(--m-surface-muted);
}

.m-select-field__options li + li {
  border-top: 1px solid var(--m-divider);
}

.m-select-field__option {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
  min-height: 52px;
  padding: var(--m-space-2) var(--m-space-4);
}

.m-select-field__option input {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  margin: 0;
  accent-color: var(--m-primary);
}

.m-select-field__text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-select-field__name {
  font-weight: 500;
}

.m-select-field__description {
  font-size: var(--m-font-size-sm);
}

.m-select-field__locked {
  flex-shrink: 0;
  font-size: var(--m-font-size-sm);
}
</style>
