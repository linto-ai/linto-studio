<template>
  <div class="media-explorer-header">
    <div class="media-explorer-header__content">
      <div class="flex flex-1 row align-center gap-medium">
        <div class="media-explorer-header__selection">
          <label class="select-all-control" :class="{ active: isAllSelected }">
            <Checkbox
              v-model="isAllSelected"
              :indeterminate="isPartiallySelected"
              :disabled="loading || totalCount === 0" />

            <span v-if="selectedCount > 0" class="selection-count">
              {{ selectedCount }} / {{ totalCount }}
            </span>

            <span v-else-if="totalCount > 0" class="total-count">
              {{ totalCount }}
            </span>

            <span v-else class="no-media">
              {{ $t("media_explorer.no_media") }}
            </span>
          </label>
        </div>

        <!-- Actions slot -->
        <div class="media-explorer-header__actions">
          <slot name="actions" />
        </div>

        <!-- Tags filter selector -->
        <div class="media-explorer-header__filters">
          <InputSelector
            v-model="search"
            :selectedTagsIds="selectedTagsIds"
            :tags="getTags"
            :find-tag="findTag"
            :allow-create="false"
            :close-on-select="true"
            id="search"
            mode="search"
            :placeholder="$t('input_selector.search_placeholder')"
            class="input-item__input fullwidth"
            @add="handleAddTag"
            @remove="handleRemoveTag"
            @search="handleSearch" />
        </div>

        <!-- Sort controls -->
        <div class="media-explorer-header__sort">
          <select
            class="sort-select"
            :value="sortField + ':' + sortOrder"
            @change="handleSortChange($event.target.value)">
            <option value="created:-1">
              {{ $t("media_explorer.sort.created_desc") }}
            </option>
            <option value="created:1">
              {{ $t("media_explorer.sort.created_asc") }}
            </option>
            <option value="last_update:-1">
              {{ $t("media_explorer.sort.last_update_desc") }}
            </option>
            <option value="last_update:1">
              {{ $t("media_explorer.sort.last_update_asc") }}
            </option>
          </select>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mediaScopeMixin } from "@/mixins/mediaScope"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import Checkbox from "@/components/atoms/Checkbox.vue"

export default {
  mixins: [mediaScopeMixin, organizationStoreMixin],
  name: "MediaExplorerHeader",
  components: {
    Checkbox,
  },
  props: {
    selectedCount: {
      type: Number,
      required: true,
    },
    totalCount: {
      type: Number,
      required: true,
    },
    loading: {
      type: Boolean,
      default: false,
    },
    // All medias for tag filtering (including filtered ones)
    allMedias: {
      type: Array,
      default: () => [],
    },
    selectedMediaIds: {
      type: Array,
      default: () => [],
    },
  },
  computed: {
    // The header filters the active organization's medias
    organizationId() {
      return this.activeOrganizationId
    },
    allTags() {
      return this.org.get("tags/allTags", [])
    },
    getTags() {
      return this.allTags.filter((tag) => tag.mediaCount > 0)
    },
    isAllSelected: {
      get() {
        return (
          this.selectedMediaIds.length === this.totalCount &&
          this.totalCount > 0
        )
      },
      set(val) {
        this.$emit(
          "update:selectedMediaIds",
          val ? this.allMedias.map((m) => m._id) : [],
        )
      },
    },
    isPartiallySelected() {
      return this.selectedCount > 0 && this.selectedCount < this.totalCount
    },
    sortField() {
      return this.$store.getters[`${this.storeScope}/getSortField`]
    },
    sortOrder() {
      return this.$store.getters[`${this.storeScope}/getSortOrder`]
    },
    search: {
      get() {
        if (this.localSearch !== undefined && this.localSearch !== null) {
          return this.localSearch
        }
        return this.searchValue || ""
      },
      set(value) {
        this.localSearch = value
      },
    },
  },
  data() {
    return {
      localSearch: null,
    }
  },
  watch: {
    // Watch store search value properly using computed property
    searchValue(storeValue) {
      // Sync local search when store changes (e.g. cleared by sidebar navigation)
      if (storeValue !== this.localSearch) {
        this.localSearch = storeValue || null
      }
    },
  },
  methods: {
    // A tag picked in the favorites or shared menu may be another
    // organization's
    findTag(tagId) {
      return (
        this.allTags.find((tag) => tag._id === tagId) ??
        this.$store.getters["tags/getCrossOrganizationTagById"](tagId)
      )
    },
    handleSearch(searchQuery = null) {
      // Use parameter if provided, otherwise use internal search value
      const formattedSearch =
        searchQuery !== null ? searchQuery.trim() : this.search.trim()

      this.$store.dispatch(`${this.storeScope}/setSearchQuery`, formattedSearch)
      this.$emit("update:selectedMediaIds", [])
    },

    handleAddTag(tag) {
      this.toggleSelectedTag(tag)
    },

    handleRemoveTag(tag) {
      this.toggleSelectedTag(tag)
    },
    handleSortChange(value) {
      const [field, order] = value.split(":")
      this.$store.dispatch(`${this.storeScope}/setSort`, {
        field,
        order: parseInt(order),
      })
    },
  },
}
</script>

<style scoped>
.media-explorer-header {
  position: sticky;
  top: 0;
  z-index: 5;
  background-color: var(--primary-soft);
  border-bottom: var(--border-block);
  transition: box-shadow 0.2s ease-in-out;
}

.media-explorer-header:not(:first-child) {
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.media-explorer-header__content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 1rem;
  min-height: 54px;
  box-sizing: border-box;
  gap: 1rem;
  flex: 1;
}

.media-explorer-header__selection {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.media-explorer-header__filters {
  display: flex;
  align-items: center;
  flex: 1;
  justify-content: center;
  min-width: 0;
}

.media-explorer-header__sort {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.sort-select {
  font-size: 0.8rem;
  padding: 0.25rem 0.4rem;
  border: 1px solid var(--neutral-30);
  border-radius: 0.25rem;
  background: var(--background-color, #fff);
  color: var(--text-color, #333);
  cursor: pointer;
  outline: none;
}

.sort-select:hover {
  border-color: var(--neutral-50);
}

.sort-select:focus {
  border-color: var(--primary-color);
}

.media-explorer-header__actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.select-all-control {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.75rem;
  background-color: var(--neutral-10);
  border: 1px solid var(--neutral-40);
  border-radius: 0.375rem;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  min-height: 32px;
  box-sizing: border-box;
  margin: 0;
}

.select-all-control:hover {
  background-color: var(--neutral-30);
}

.select-all-control.active {
  background-color: var(--primary-color);
  border-color: var(--primary-color);
  color: white;
}

.selection-count {
  font-size: 0.875rem;
  font-weight: 600;
  color: inherit;
}

.total-count {
  font-size: 0.875rem;
  color: var(--text-muted, #666);
}

.no-media {
  font-size: 0.875rem;
  color: var(--text-muted, #999);
  font-style: italic;
}

.input-item {
  padding: 0;
  padding-left: 0.25rem;
  border: 1px solid var(--neutral-40);
  background-color: var(--neutral-10);
}

/* Responsive design */
@media (max-width: 1100px) {
  .media-explorer-header__content {
    padding: 0.5rem;
  }

  .media-explorer-header__content > .flex.flex-1.row.align-center.gap-medium {
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .media-explorer-header__selection {
    flex: 0 0 auto;
    order: 1;
  }

  .media-explorer-header__actions {
    flex: 0 0 auto;
    order: 2;
    margin-left: auto;
  }

  .media-explorer-header__filters {
    flex: 1 1 100%;
    order: 3;
    width: 100%;
    min-width: 0;
  }
}

@media (max-width: 480px) {
  .media-explorer-header__content {
    gap: 0.75rem;
  }
}
</style>
