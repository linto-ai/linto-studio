<script setup lang="ts">
import { useTemplateRef, watch } from "vue"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import { formatTime } from "../../utils"
import type { SearchPluginApi } from "../../core/types"

const props = defineProps<{
  search: SearchPluginApi
}>()

const { t } = useI18n()
const listRef = useTemplateRef<HTMLOListElement>("list")

// Stepping with Enter or the arrows moves the current row: keep it in view.
watch(props.search.currentIndex, scrollCurrentIntoView, { flush: "post" })

function scrollCurrentIntoView(): void {
  listRef.value
    ?.querySelector('[aria-current="true"]')
    ?.scrollIntoView({ block: "nearest" })
}

// One tab stop for the whole list (roving tabindex), so up to 999 rows never
// stand between the field and the rest of the sidebar: the arrow keys move
// between rows, Enter or a click selects one.
function onListKeydown(event: KeyboardEvent): void {
  const rows = [
    ...(listRef.value?.querySelectorAll<HTMLButtonElement>(".search-result") ??
      []),
  ]
  const from = rows.indexOf(event.target as HTMLButtonElement)
  if (from === -1) return
  const last = rows.length - 1
  const targets: Record<string, number> = {
    ArrowDown: Math.min(from + 1, last),
    ArrowUp: Math.max(from - 1, 0),
    Home: 0,
    End: last,
  }
  const to = targets[event.key]
  if (to === undefined) return
  event.preventDefault()
  rows[to]!.focus()
}
</script>

<template>
  <ol
    ref="list"
    class="search-results"
    :aria-label="t('search.results')"
    @keydown="onListKeydown">
    <li v-for="(match, i) in search.matches.value" :key="match.id">
      <button
        type="button"
        class="search-result"
        :aria-current="i === search.currentIndex.value ? 'true' : undefined"
        :tabindex="i === search.currentIndex.value ? 0 : -1"
        @click="search.select(i)">
        <time
          v-if="match.time !== null"
          class="search-result__time"
          :datetime="`PT${Math.floor(match.time)}S`"
          >{{ formatTime(match.time) }}</time
        >
        <span class="search-result__excerpt"
          >{{ match.excerpt.before }}<mark>{{ match.excerpt.match }}</mark
          >{{ match.excerpt.after }}</span
        >
      </button>
    </li>
  </ol>
</template>

<style scoped>
/* Fills the rest of the panel and scrolls on its own: stepping through the
   matches keeps the current row in view (scrollIntoView) without scrolling
   the field and the arrows out of the sidebar. */
.search-results {
  flex: 1;
  min-height: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xxs);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.transcript-ui-root .search-result {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: baseline;
  gap: var(--spacing-sm);
  width: 100%;
  padding: var(--spacing-xs) var(--spacing-sm);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: background-color var(--transition-duration);
}

.transcript-ui-root .search-result:hover {
  background-color: var(--color-surface-hover);
}

.transcript-ui-root .search-result:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.transcript-ui-root .search-result[aria-current="true"] {
  border-color: var(--color-primary);
  background-color: color-mix(in srgb, var(--color-primary) 8%, transparent);
  color: var(--color-text-primary);
}

/* text-secondary, not muted: muted falls under 4.5:1 on the hover and
   current backgrounds at this size. */
.search-result__time {
  flex-shrink: 0;
  font-family: var(--font-family-mono);
  font-variant-numeric: tabular-nums;
  color: var(--color-text-secondary);
}

/* A long unbroken word (an address) wraps instead of widening the list. */
.search-result__excerpt {
  min-width: 0;
  overflow-wrap: anywhere;
}

.search-result__excerpt mark {
  background: none;
  color: inherit;
  font-weight: 700;
}
</style>
