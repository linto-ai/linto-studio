<template>
  <Popover
    :close-on-click-outside="closeOnClickOutside"
    :closeOnClick="closeOnClick"
    :close-on-escape="closeOnEscape"
    :overlay="overlay"
    :full-width="fullWidth"
    :content-class="mergedContentClass"
    :disabled="disabled"
    :max-height="maxHeight"
    v-bind="$attrs"
    ref="popover"
    @input="onPopoverToggle"
    @keydown="onKeyDown">
    <template #trigger="{ open }">
      <slot
        name="trigger"
        :open="open"
        :listboxId="listboxId"
        :ariaProps="triggerAriaProps(open)">
        <PopoverListTriggerMultiple
          v-if="isMultiSelection"
          :items="currentItems"
          :placeholder="effectivePlaceholder"
          :label="ariaLabel"
          :open="open"
          :ariaProps="triggerAriaProps(open)"
          :disabled="disabled"
          :fullWidth="fullWidth"
          @remove="toggleSelection"
          @clear="clearSelection" />
        <Button
          v-else
          :iconRight="open ? 'caret-up' : 'caret-down'"
          v-bind="{ ...$attrs, ...triggerAriaProps(open) }"
          :disabled="disabled"
          :block="fullWidth"
          :avatar="selectedItem?.avatar"
          :icon="triggerIcon"
          :icon-weight="selectedItem?.iconWeight"
          :label="hasSelection ? labelButton : effectivePlaceholder"
          class="popover-list__trigger custom"
          :class="{ 'popover-list__trigger--placeholder': !hasSelection }">
          <template v-if="hasSelection && $scopedSlots['trigger-content']">
            <slot
              name="trigger-content"
              :selectedItem="selectedItem"
              :label="labelButton" />
          </template>
        </Button>
      </slot>
    </template>
    <template #content>
      <!-- The clicks stay in the list, which decides alone when it closes
           (see handleClickItem): the popover would close on any of them. -->
      <div
        class="popover-list__content"
        v-if="asyncSearch || (items && items.length)"
        @click.stop>
        <!-- Header: select all + search -->
        <div v-if="hasSearch || showSelectAll" class="popover-list__header">
          <Checkbox
            v-if="showSelectAll"
            :value="allFilteredSelected"
            :indeterminate="someFilteredSelected && !allFilteredSelected"
            @input="toggleSelectAll"
            class="popover-list__checkbox"
            :aria-label="$t('popover_list.select_all')" />
          <SearchInput
            v-if="hasSearch"
            v-model="searchQuery"
            compact
            fullwidth
            role="combobox"
            :aria-controls="listboxId"
            aria-expanded="true"
            :aria-activedescendant="activeDescendantId"
            aria-autocomplete="list"
            :placeholder="effectiveSearchPlaceholder"
            :label="$t('popover_list.search')"
            @keydown.stop="onSearchKeyDown" />
        </div>

        <div
          role="listbox"
          :id="listboxId"
          :aria-label="ariaLabel"
          :aria-multiselectable="isMultiSelection || null"
          :aria-activedescendant="hasSearch ? null : activeDescendantId"
          :tabindex="hasSearch ? null : 0">
          <!-- Loading state -->
          <div v-if="loading" class="popover-list__loading">
            <Loading block :background="false" />
          </div>

          <!-- Async mode: no query yet, show current selection -->
          <template
            v-else-if="
              asyncSearch &&
              !searchQuery &&
              selectedItems.length > 0 &&
              selection
            ">
            <div
              v-for="(item, index) in selectedItems"
              :key="'selected-' + (item.id ?? index)"
              class="popover-list__item popover-list__item--selection"
              role="option"
              :aria-selected="true"
              @click="onSelectionItemClick(item, $event)">
              <Checkbox
                :id="getCheckboxId('selected-' + index)"
                :value="true"
                @input="handleClickItem(item)"
                class="popover-list__checkbox" />
              <label
                :for="getCheckboxId('selected-' + index)"
                class="popover-list__checkbox-label">
                <slot name="item" :item="item">
                  <span class="popover-list__item__name">{{ item.name }}</span>
                </slot>
              </label>
            </div>
          </template>

          <!-- Empty search results -->
          <div
            v-else-if="filteredItems.length === 0"
            class="popover-list__empty">
            {{ $t("popover_list.no_results") }}
          </div>

          <!-- Selection mode: checkbox items -->
          <template v-else-if="selection">
            <template v-for="(item, index) in filteredItems">
              <div
                v-if="startsGroup(index)"
                :key="`group-${item.group}`"
                class="popover-list__group"
                role="presentation">
                {{ item.group }}
              </div>
              <div
                :key="item.id ?? index"
                :id="getItemId(index)"
                class="popover-list__item popover-list__item--selection"
                :class="{
                  'popover-list__item--highlighted':
                    hasKeyboardNavigation && highlightedIndex === index,
                  'popover-list__item--locked': isLocked(item),
                }"
                role="option"
                :aria-selected="isSelected(item)"
                :aria-disabled="isLocked(item) ? 'true' : null"
                @mouseenter="highlightedIndex = index"
                @click="onSelectionItemClick(item, $event)">
                <Checkbox
                  :id="getCheckboxId(index)"
                  :value="isSelected(item)"
                  :disabled="isLocked(item)"
                  @input="handleClickItem(item)"
                  class="popover-list__checkbox" />
                <label
                  :for="getCheckboxId(index)"
                  class="popover-list__checkbox-label">
                  <slot name="item" :item="item">
                    <span class="popover-list__item__name">{{
                      item.name
                    }}</span>
                    <span
                      v-if="item.description"
                      class="popover-list__item__description"
                      :class="{ 'text-cut': cropDescriptions }"
                      :title="cropDescriptions ? item.description : null">
                      {{ item.description }}
                    </span>
                  </slot>
                </label>
                <span v-if="isLocked(item)" class="popover-list__item__locked">
                  {{ $t("popover_list.locked") }}
                </span>
              </div>
            </template>
          </template>

          <!-- Normal mode: button items -->
          <template v-else>
            <div
              v-for="(item, index) in filteredItems"
              :key="item.id ?? index"
              :id="getItemId(index)"
              class="popover-list__item"
              role="option"
              :aria-selected="isSelected(item)"
              @mouseenter="highlightedIndex = index">
              <Button
                :icon="itemIcon(item)"
                :icon-position="item.iconPosition || 'left'"
                :icon-weight="item.iconWeight"
                :avatar="item.avatar"
                :avatar-text="item.avatarText"
                :icon-right="item.iconRight"
                :hovered="highlightedIndex === index"
                @click="handleClickItem(item)"
                :size="size"
                :color="itemColor(item)">
                <slot name="item" :item="item">
                  <div class="flex col">
                    <span class="popover-list__item__name text-cut">{{
                      item.name
                    }}</span>
                    <span
                      class="popover-list__item__description"
                      :class="{ 'text-cut': cropDescriptions }"
                      :title="cropDescriptions ? item.description : null"
                      v-if="item.description">
                      {{ item.description }}
                    </span>
                  </div>
                </slot>
              </Button>
            </div>
          </template>
        </div>
      </div>
    </template>
  </Popover>
</template>

<script>
import { mapGetters } from "vuex"
import Popover from "./Popover.vue"
import Loading from "./Loading.vue"
import Checkbox from "./Checkbox.vue"
import PopoverListTriggerMultiple from "./PopoverListTriggerMultiple.vue"
import SearchInput from "./SearchInput.vue"
import { debounceMixin } from "@/mixins/debounce"
import { generateId } from "@/tools/generateId.js"
import { normalizeSearchText } from "@/tools/normalizeSearchText.js"
import { computeScrollTopToReveal } from "@/tools/computeScrollTopToReveal.js"
import { isSameItemList } from "@/tools/isSameItemList.js"

// The sticky search header covers the top of the scrolling list: it is
// measured, as its height depends on its content.
function measureVisibleListRect(container) {
  const containerRect = container.getBoundingClientRect()
  const top = containerRect.top + container.clientTop
  const header = container.querySelector(".popover-list__header")
  return {
    top: header?.getBoundingClientRect().bottom ?? top,
    bottom: top + container.clientHeight,
  }
}

export default {
  name: "PopoverList",
  mixins: [debounceMixin],
  components: {
    Popover,
    Loading,
    Checkbox,
    PopoverListTriggerMultiple,
    SearchInput,
  },
  props: {
    /**
     * @type {Array<ListItem>}
     * @description List of items to display in the popover
     * @property {string|null} id - The id of the item, what the v-model holds (null for a "none" pinned entry)
     * @property {string} name - The name of the item
     * @property {string} description? - The description of the item (optional)
     * @property {string} icon? - The icon of the item (optional)
     * @property {string} iconPosition? - The position of the icon (optional, default: "left")
     * @property {string} iconWeight? - The weight of the icon (optional, default: "regular")
     * @property {string} color? - The color of the item (optional, default: "primary")
     * @property {string} iconRight? - The right icon of the item (optional)
     * @property {string} group? - Heading of the item's group, in selection mode (optional)
     * @property {boolean} exclusive? - Replaces the other items when selected: the multi-selection trigger shows it as plain text, without a way to remove it (optional)
     * @property {boolean} locked? - Always selected in a multi-selection, without a way to remove it. The v-model says nothing of it: it neither has to hold it nor gets it (optional)
     */
    items: {
      type: Array,
      required: true,
    },
    color: {
      type: String,
      default: "neutral",
    },
    closeOnClickOutside: {
      type: Boolean,
      default: true,
    },
    closeOnEscape: {
      type: Boolean,
      default: true,
    },
    // A dropdown doesn't dim the page like a modal does.
    overlay: {
      type: Boolean,
      default: false,
    },
    size: {
      type: String,
      default: "sm",
    },
    disabled: {
      type: Boolean,
      default: false,
    },
    /**
     * Enables the selection mode where the list behaves like a select component.
     */
    selection: {
      type: Boolean,
      default: false,
    },
    /**
     * Enables the multi-selection mode where the list behaves like a select component.
     */
    multiple: {
      type: Boolean,
      default: false,
    },
    /**
     * v-model binding of selected items.
     * Can be an object, a string, an array of item ids (string) or an array of full item objects.
     */
    value: {
      // Array for multi-select, otherwise single id/object or null
      type: [Array, String, Object, Number, null],
      default: () => [],
    },
    /**
     * Offers the "select all" checkbox of the multi-selection mode.
     */
    selectAll: {
      type: Boolean,
      default: true,
    },
    /**
     * When true, the component will emit the full item object instead of its id in the v-model.
     */
    returnObjects: {
      type: Boolean,
      default: false,
    },
    /**
     * When true, the popover will automatically close after an item click
     * (ignored in a multi-selection, see `isMultiSelection`). A click inside
     * the list closes it in no other way: `closeOnClick` only concerns the
     * trigger.
     */
    closeOnItemClick: {
      type: Boolean,
      default: true,
    },
    /**
     * If true, clicking on the trigger will close the menu
     */
    closeOnClick: {
      type: Boolean,
      default: true,
    },
    /**
     * Accessible label for the listbox (screen readers)
     */
    ariaLabel: {
      type: String,
      default: null,
    },
    /**
     * Enable search/filter input
     */
    searchable: {
      type: Boolean,
      default: false,
    },
    /**
     * Placeholder text for search input
     */
    searchPlaceholder: {
      type: String,
      default: null,
    },
    /**
     * Async search function. Takes query string, returns Promise<items[]>.
     * When provided, items prop is ignored and search is done via this function.
     */
    asyncSearch: {
      type: Function,
      default: null,
    },
    /**
     * Selected items to display at top (useful in async mode to show current selection)
     */
    selectedItems: {
      type: Array,
      default: () => [],
    },
    /**
     * Items always rendered at the top of the list, regardless of the search
     * query (e.g. a "global"/"none" entry). Same shape as `items`.
     */
    pinnedItems: {
      type: Array,
      default: () => [],
    },
    /**
     * If true, the popover will take the full width of the trigger element.
     */
    fullWidth: {
      type: Boolean,
      default: false,
    },
    /**
     * Cuts each description to one line, the whole of it in a tooltip: for
     * long ones, such as the words of a dictionary.
     */
    cropDescriptions: {
      type: Boolean,
      default: false,
    },
    /**
     * Label shown in the default trigger when nothing is selected (a generic
     * one when not given).
     */
    placeholder: {
      type: String,
      default: null,
    },
    /**
     * Icon shown in the default trigger when nothing is selected.
     */
    placeholderIcon: {
      type: String,
      default: null,
    },
    /**
     * Extra class applied to the teleported popover content, letting a parent
     * style the floating list (it lives outside the parent's DOM subtree).
     */
    contentClass: {
      type: String,
      default: "",
    },
    /**
     * Height in pixels beyond which the list scrolls, even with more room.
     */
    maxHeight: {
      type: Number,
      default: 450,
    },
  },
  emits: ["click", "update:value", "input", "toggle"],
  methods: {
    /**
     * Closes the popover programmatically.
     */
    close() {
      this.$refs.popover?.close()
    },
    // A search result mixes the groups: no heading there.
    startsGroup(index) {
      const { group } = this.filteredItems[index]
      return (
        Boolean(group) &&
        !this.searchQuery.trim() &&
        group !== this.filteredItems[index - 1]?.group
      )
    },
    isSame(value, item) {
      if (typeof value === "object" && value !== null) {
        return value.id === item.id
      }
      return value === item.id
    },
    isLocked(item) {
      return this.multiple && item.locked === true
    },
    isSelected(item) {
      if (this.isLocked(item)) return true
      if (this.multiple) {
        const current = Array.isArray(this.value) ? this.value : []
        return current.some((v) => this.isSame(v, item))
      }
      // single select
      return this.isSame(this.value, item)
    },
    /**
     * Emits both update:value and input events for v-model compatibility.
     */
    emitValue(value) {
      this.$emit("update:value", value)
      this.$emit("input", value)
    },
    toggleSelection(item) {
      if (this.isLocked(item)) return
      if (this.multiple) {
        const current = Array.isArray(this.value) ? [...this.value] : []
        const selected = this.isSelected(item)
        let updated
        if (selected) {
          updated = current.filter((v) => !this.isSame(v, item))
        } else {
          updated = [...current, this.returnObjects ? item : item.id]
        }
        this.emitValue(updated)
      } else {
        // single selection: either select or deselect (null)
        const selected = this.isSelected(item)
        const updated = selected ? null : this.returnObjects ? item : item.id
        this.emitValue(updated)
      }
    },
    toggleSelectAll() {
      if (!this.multiple) return
      const current = Array.isArray(this.value) ? [...this.value] : []
      let updated

      if (this.allFilteredSelected) {
        // Deselect all filtered items (keep items not in filteredItems)
        updated = current.filter(
          (v) => !this.filteredItems.some((item) => this.isSame(v, item)),
        )
      } else {
        // Select all filtered items (add missing ones)
        const toAdd = this.filteredItems
          .filter((item) => !this.isSelected(item))
          .map((item) => (this.returnObjects ? item : item.id))
        updated = [...current, ...toAdd]
      }

      this.emitValue(updated)
    },
    clearSelection() {
      this.emitValue([])
    },
    // The row around the checkbox: a click on the checkbox or its label
    // already reaches it through the checkbox.
    onSelectionItemClick(item, event) {
      if (event.target === event.currentTarget) {
        this.handleClickItem(item)
      }
    },
    // The clicks inside the list never reach the popover (see the content):
    // closing after a click is decided here only.
    handleClickItem(item) {
      switch (true) {
        case this.selection:
          this.toggleSelection(item)
          // A multi-selection stays open to choose the next one.
          if (!this.isMultiSelection && this.closeOnItemClick) {
            this.$nextTick(this.close)
          }
          break
        case Boolean(item.to) && this.closeOnItemClick:
          // Closed before leaving the page
          this.close()
          this.$nextTick(() => this.$router.push(item.to))
          break
        default:
          this.$emit("click", item)
          this.emitValue(item.id)
          if (this.closeOnItemClick) this.$nextTick(this.close)
      }
    },
    /**
     * Returns the computed color for an item based on selection mode.
     */
    itemColor(item) {
      if (!this.selection) return item.color || this.color
      return this.isSelected(item) ? this.color : this.color + "-soft"
    },
    /**
     * Returns the icon for an item based on selection mode.
     * In selection mode, we use Checkbox component instead of icon.
     */
    itemIcon(item) {
      if (this.selection) {
        return undefined
      }
      return item.icon
    },
    getItemId(index) {
      return `${this.listboxId}-option-${index}`
    },
    getCheckboxId(index) {
      return `${this.listboxId}-checkbox-${index}`
    },
    /**
     * Handles keyboard navigation for the listbox.
     * @param {KeyboardEvent} e
     * @param {Object} options
     * @param {boolean} options.enableHomeEnd - Whether Home/End keys are supported
     * @returns {boolean} - Whether the event was handled
     */
    handleKeyboardNavigation(e, { enableHomeEnd = false } = {}) {
      const isHandled = this.handleNavigationKey(e, { enableHomeEnd })
      if (isHandled) this.hasKeyboardNavigation = true
      return isHandled
    },
    handleNavigationKey(e, { enableHomeEnd }) {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault()
          this.highlightNext()
          return true
        case "ArrowUp":
          e.preventDefault()
          this.highlightPrevious()
          return true
        case "Enter":
          e.preventDefault()
          if (this.filteredItems[this.highlightedIndex]) {
            this.handleClickItem(this.filteredItems[this.highlightedIndex])
          }
          return true
        case "Escape":
          e.preventDefault()
          this.close()
          return true
        case "Home":
          if (enableHomeEnd) {
            e.preventDefault()
            this.highlightedIndex = 0
            return true
          }
          return false
        case "End":
          if (enableHomeEnd) {
            e.preventDefault()
            this.highlightedIndex = Math.max(0, this.filteredItems.length - 1)
            return true
          }
          return false
        default:
          return false
      }
    },
    onKeyDown(e) {
      this.handleKeyboardNavigation(e, { enableHomeEnd: true })
    },
    onPopoverToggle(isOpen) {
      if (isOpen) {
        // Reset search query and async items
        this.searchQuery = ""
        this.hasKeyboardNavigation = false
        this.asyncItems = []
        // Reset highlighted index to selected item or first item
        const selectedIndex = this.filteredItems.findIndex((item) =>
          this.isSame(this.value, item),
        )
        this.highlightedIndex = selectedIndex >= 0 ? selectedIndex : 0
      }
      this.$emit("toggle", isOpen)
    },
    onSearchKeyDown(e) {
      this.handleKeyboardNavigation(e)
    },
    triggerAriaProps(open) {
      return {
        "aria-haspopup": "listbox",
        "aria-expanded": open,
        "aria-controls": this.listboxId,
      }
    },
    highlightNext() {
      if (this.filteredItems.length === 0) return
      if (this.highlightedIndex >= this.filteredItems.length - 1) {
        this.highlightedIndex = 0
      } else {
        this.highlightedIndex += 1
      }
    },
    highlightPrevious() {
      if (this.filteredItems.length === 0) return
      if (this.highlightedIndex <= 0) {
        this.highlightedIndex = this.filteredItems.length - 1
      } else {
        this.highlightedIndex -= 1
      }
    },
    async performAsyncSearch(query) {
      if (this.isDestroyed) return
      this.loading = true
      try {
        const results = await this.debouncedSearch(this.asyncSearch, query)
        // Only update if query hasn't changed and component is still alive
        if (!this.isDestroyed && this.searchQuery === query) {
          this.asyncItems = results ?? []
        }
      } catch (error) {
        if (!this.isDestroyed) {
          console.error("Async search error:", error)
          this.asyncItems = []
        }
      } finally {
        if (!this.isDestroyed) {
          this.loading = false
        }
      }
    },
    /**
     * Scrolls the highlighted item into view within the listbox.
     */
    scrollHighlightedIntoView() {
      this.$nextTick(() => {
        const item = document.getElementById(
          this.getItemId(this.highlightedIndex),
        )
        const container = this.$refs.popover?.findContent()
        if (!item || !container) return

        container.scrollTo({
          top: computeScrollTopToReveal({
            scrollTop: container.scrollTop,
            itemRect: item.getBoundingClientRect(),
            visibleRect: measureVisibleListRect(container),
          }),
          behavior: "smooth",
        })
      })
    },
  },
  data() {
    return {
      highlightedIndex: 0,
      // The checkboxes show the highlight only once the keyboard moves it:
      // on opening, it would only mark the first item.
      hasKeyboardNavigation: false,
      uid: generateId(),
      searchQuery: "",
      loading: false,
      asyncItems: [],
      isDestroyed: false,
    }
  },
  computed: {
    ...mapGetters("system", ["isMobile"]),
    mergedContentClass() {
      return [this.contentClass, this.isMobile ? "popover-list__mobile" : ""]
        .filter(Boolean)
        .join(" ")
    },
    hasSearch() {
      return this.searchable || !!this.asyncSearch
    },
    effectiveSearchPlaceholder() {
      return (
        this.searchPlaceholder ?? this.$t("popover_list.search_placeholder")
      )
    },
    effectivePlaceholder() {
      return this.placeholder ?? this.$t("popover_list.placeholder")
    },
    /**
     * Returns all available items for lookup (items + selectedItems for async mode).
     */
    allAvailableItems() {
      if (this.asyncSearch) {
        // In async mode, combine pinned + selectedItems with asyncItems (avoid duplicates)
        const combined = [...this.pinnedItems, ...this.selectedItems]
        for (const item of this.asyncItems) {
          if (!combined.some((i) => this.isSame(i.id, item))) {
            combined.push(item)
          }
        }
        return combined
      }
      return [...this.pinnedItems, ...this.items]
    },
    // The selected items of the multi-selection mode
    currentItems() {
      return this.allAvailableItems.filter(this.isSelected)
    },
    labelButton() {
      const item = this.selectedItem
      return item ? item.name : ""
    },
    // Also read from the array value of a lone item in multiple mode.
    selectedItem() {
      return this.currentItems[0]
    },
    /**
     * Whether the trigger currently reflects a selected value (vs the
     * placeholder/empty state).
     */
    hasSelection() {
      // An item explicitly matches the current value: covers pinned entries
      // whose id is null (e.g. a "global" option).
      if (this.selectedItem) return true
      const value = this.value
      if (Array.isArray(value)) return value.length > 0
      return value !== null && value !== undefined && value !== ""
    },
    /**
     * Icon for the default trigger: the selected item's icon, or the
     * placeholder icon when nothing is selected.
     */
    triggerIcon() {
      return this.hasSelection ? this.selectedItem?.icon : this.placeholderIcon
    },
    listboxId() {
      return `popover-list-${this.uid}`
    },
    activeDescendantId() {
      if (this.filteredItems && this.filteredItems.length > 0) {
        return this.getItemId(this.highlightedIndex)
      }
      return null
    },
    showSelectAll() {
      return this.selection && this.isMultiSelection && this.selectAll
    },
    /**
     * Whether the multi-selection interface applies. A lone item gets the
     * single-selection one: "select all" and the count would repeat its
     * checkbox. The v-model keeps the array format of `multiple`.
     * Async results come and go with the query: their count decides nothing.
     */
    isMultiSelection() {
      return (
        this.multiple &&
        (Boolean(this.asyncSearch) || this.allAvailableItems.length > 1)
      )
    },
    filteredItems() {
      let base
      // Async search mode: use asyncItems directly
      if (this.asyncSearch) {
        base = this.asyncItems
      } else if (!this.searchable || !this.searchQuery.trim()) {
        // Static mode with no search or empty query
        base = this.items
      } else {
        // Static mode with local filtering
        const query = normalizeSearchText(this.searchQuery.trim())
        base = this.items.filter((item) => {
          const name = normalizeSearchText(item.name || "")
          const description = normalizeSearchText(item.description || "")
          return name.includes(query) || description.includes(query)
        })
      }
      // Pinned items always on top, regardless of the search query
      if (this.pinnedItems.length) {
        const rest = base.filter(
          (item) => !this.pinnedItems.some((p) => this.isSame(p.id, item)),
        )
        return [...this.pinnedItems, ...rest]
      }
      return base
    },
    allFilteredSelected() {
      if (this.filteredItems.length === 0) return false
      return this.filteredItems.every((item) => this.isSelected(item))
    },
    someFilteredSelected() {
      return this.filteredItems.some((item) => this.isSelected(item))
    },
  },
  watch: {
    items(items, previousItems) {
      // Parents rebuild their list on every selection: the highlight, and
      // the scroll that follows it, stay put while the items are the same.
      if (isSameItemList(items, previousItems)) return
      // Reset highlight when the list content changes (e.g. drill-down
      // navigation) so keyboard actions never target a stale index.
      this.highlightedIndex = 0
    },
    searchQuery: {
      handler(query) {
        // Reset highlight to first item when search changes
        this.highlightedIndex = 0

        // Trigger async search if provided
        if (this.asyncSearch) {
          if (query) {
            this.performAsyncSearch(query)
          } else {
            this.asyncItems = []
          }
        }
      },
    },
    highlightedIndex() {
      this.scrollHighlightedIntoView()
    },
  },
  beforeDestroy() {
    this.isDestroyed = true
  },
}
</script>

<style lang="scss">
.popover-wrapper {
  border-radius: 4px;
  display: flex;
}
.popover-list__content {
  display: flex;
  flex-direction: column;
  gap: 0;
  outline: none;
  background-color: var(--background-primary);

  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
}

.popover-list__group {
  padding: 0.5rem 0.5rem 0.25rem;
  font-size: var(--text-xs);
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-secondary);
}

.popover-list__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-bottom: 1px solid var(--neutral-20);
  position: sticky;
  top: 0;
  background: var(--background-app);
  z-index: 1;
}

.popover-list__empty {
  padding: 1rem;
  text-align: center;
  color: var(--text-secondary);
  font-size: 0.875rem;
}

.popover-list__loading {
  padding: 1rem;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60px;
}

.popover-list__item {
  width: 100%;
  box-sizing: border-box;
  display: flex;

  .btn {
    width: 100%;
    justify-content: flex-start;
    border-radius: 0;
    text-align: left;
    transform: none;
    box-shadow: none;
    border: none !important;
    padding: 0.5rem 0.75rem;
    //color: var(--text-primary);

    &.tertiary {
      color: var(--tertiary-color);
    }

    &:hover,
    &.btn--hovered {
      background-color: var(--primary-color);
      color: var(--primary-contrast);

      .popover-list__item__description {
        color: var(--primary-contrast);
      }
    }

    .icon {
      background-color: transparent;
    }
  }

  &__description {
    color: var(--text-secondary);
    font-size: 0.9em;
  }
}

// Selection mode item styling
.popover-list__item--selection {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover,
  &.popover-list__item--highlighted {
    background-color: var(--primary-soft);
  }
}

.popover-list__checkbox {
  flex-shrink: 0;
  cursor: pointer;
}

.popover-list__item__locked {
  flex-shrink: 0;
  color: var(--text-secondary);
  font-size: var(--text-xs);
}

.popover-list__item__description {
  font-weight: 400;
}

.popover-list__checkbox-label {
  color: var(--text-primary);
  font-weight: 500;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  cursor: pointer;
  flex: 1;
  min-width: 0;
  padding-bottom: 0;
  margin-bottom: 0;
  // Not the size and line height of the form labels (forms.scss).
  font-size: inherit;
  line-height: inherit;
}

.popover-list__item--locked,
.popover-list__item--locked .popover-list__checkbox-label {
  cursor: default;
}

.popover-list__mobile {
  position: fixed !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  top: auto !important;
  border: 1px solid var(--neutral-20);
  border-radius: 4px 4px 0 0;
  width: 100vw !important;
  max-width: 100vw !important;
  max-height: 80vh !important;
  box-shadow: 0 -2px 16px rgba(0, 0, 0, 0.25);

  .popover-list__content {
    //padding: 0.5rem;
    gap: 0.25rem;
  }
}

// Default trigger button styling (inherits input styles from forms.scss)
.popover-list__trigger {
  display: flex;
  justify-content: space-between;
  // The widest size of the inputs: its container fits its content, so the
  // trigger would otherwise shrink to its label.
  width: 20rem;
  max-width: 100%;
  padding-block: 0;
  padding-right: 0;
  overflow: hidden;
  --btn-font-size: 1em;

  .label {
    text-align: left;
  }

  // Otherwise bounded like the inputs it inherits from.
  .popover-trigger--full-width > & {
    width: 100%;
    min-width: 0;
    max-width: none;
  }

  // Nothing selected: the label reads as the placeholder of an input.
  &--placeholder .label {
    color: var(--text-secondary);
  }

  // The caret, in the same zone as PopoverListTriggerMultiple.
  > .icon-svg:last-child {
    box-sizing: content-box;
    flex-shrink: 0;
    align-self: stretch;
    width: 1rem;
    height: auto;
    margin-left: auto;
    padding: 0 var(--small-gap);
    border-left: var(--border-block);
    background: color-mix(in srgb, var(--text-primary) 5%, transparent);
    // PhIcon sets its color inline.
    color: var(--text-secondary) !important;
  }

  &:hover:not(:disabled) > .icon-svg:last-child {
    background: color-mix(in srgb, var(--text-primary) 10%, transparent);
  }
}
</style>
