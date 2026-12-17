<script setup lang="ts">
import { Button, SearchField } from "@linto-ai/transcript-ui-ui"
import { computed, onBeforeUnmount, onMounted } from "vue"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import SearchResultList from "./SearchResultList.vue"
import type { SearchPluginApi } from "../../core/types"

const props = defineProps<{
  search: SearchPluginApi
}>()

const { t } = useI18n()

const matchCount = computed(() => props.search.matches.value.length)
const hasQuery = computed(() => props.search.query.value.trim() !== "")

// The matches are painted only while this field is on screen.
onMounted(() => props.search.setVisible(true))
onBeforeUnmount(() => props.search.setVisible(false))

// Announced as it changes (aria-live).
const status = computed(() => {
  if (!hasQuery.value) return ""
  if (matchCount.value === 0) return t("search.noResult")
  const total = props.search.isTruncated.value
    ? `${matchCount.value}+`
    : matchCount.value
  return t("search.position", {
    count: matchCount.value,
    current: props.search.currentIndex.value + 1,
    total,
  })
})

// Enter goes to the next match (the form's submit), Shift+Enter to the
// previous one, Escape empties the field — and stops there: the editor
// also clears its turn selection on Escape, a second action for one key.
function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Enter" && event.shiftKey) {
    event.preventDefault()
    props.search.previous()
  } else if (event.key === "Escape" && props.search.query.value !== "") {
    event.stopPropagation()
    props.search.clear()
  }
}
</script>

<template>
  <!-- Not <search>: Vue does not know that element yet and would resolve it
       as a component. -->
  <section class="search-panel" role="search" :aria-label="t('search.label')">
    <form @submit.prevent="search.next()">
      <SearchField
        :model-value="search.query.value"
        :label="t('search.label')"
        :placeholder="t('search.placeholder')"
        @update:model-value="search.setQuery($event)"
        @keydown="onKeydown" />
    </form>
    <div class="search-panel__status">
      <p class="search-panel__count" aria-live="polite">{{ status }}</p>
      <template v-if="matchCount > 0">
        <Button
          icon="chevron-up"
          size="sm"
          variant="transparent"
          :aria-label="t('search.previous')"
          @click="search.previous()" />
        <Button
          icon="chevron-down"
          size="sm"
          variant="transparent"
          :aria-label="t('search.next')"
          @click="search.next()" />
      </template>
    </div>
    <SearchResultList v-if="matchCount > 0" :search="search" />
  </section>
</template>

<style scoped>
.search-panel {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  min-height: 0;
}

.search-panel__status {
  display: flex;
  align-items: center;
  gap: var(--spacing-xxs);
}

.search-panel__count {
  flex: 1;
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}
</style>
