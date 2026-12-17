import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from "vue"
import { useCore } from "../core"
import type { SearchMatch } from "../core/types"
import { computeMatchRanges } from "../utils/computeMatchRanges"
import { findTextRange } from "../utils/findTextRange"
import { updateHighlight } from "../utils/updateHighlight"
import { centerRangeInContainer } from "../utils/centerRangeInContainer"

// Names selected by the ::highlight() rules of base.css.
const MATCH_HIGHLIGHT = "transcript-search-match"
const CURRENT_HIGHLIGHT = "transcript-search-current"

/**
 * Paints the search plugin's matches over the rendered turns (CSS Custom
 * Highlight API: nothing is added to the text, the turns never re-render)
 * and scrolls to the match the search reveals. Paints nothing while the
 * search field is not on screen (split view, narrow window), and does
 * nothing without the search plugin.
 *
 * The ranges are taken again only when the matches or the rendered text
 * change; stepping to another match just moves one range from a highlight
 * to the other.
 */
export function useSearchHighlights(
  scrollContainer: Readonly<Ref<HTMLElement | null | undefined>>,
): void {
  const core = useCore()
  const search = core.search
  if (!search) return

  /** Every painted match, by id; the current one is in CURRENT_HIGHLIGHT,
   *  the others in MATCH_HIGHLIGHT. */
  let ranges = new Map<string, Range>()
  let currentRange: Range | null = null

  function paintAll(): void {
    erase()
    const container = scrollContainer.value
    if (!container || !search!.isVisible.value) return
    ranges = computeMatchRanges(
      container,
      search!.matches.value,
      editingTurnId(),
    )
    currentRange = findCurrentRange()
    const others = [...ranges.values()].filter((r) => r !== currentRange)
    updateHighlight(MATCH_HIGHLIGHT, { add: others })
    updateHighlight(CURRENT_HIGHLIGHT, { add: toList(currentRange) })
  }

  // The old current goes back among the matches, the new one leaves them.
  function paintCurrent(): void {
    const previous = currentRange
    const next = findCurrentRange()
    if (next === previous) return
    updateHighlight(MATCH_HIGHLIGHT, { remove: toList(next), add: toList(previous) })
    updateHighlight(CURRENT_HIGHLIGHT, { remove: toList(previous), add: toList(next) })
    currentRange = next
  }

  function erase(): void {
    updateHighlight(MATCH_HIGHLIGHT, { remove: [...ranges.values()] })
    updateHighlight(CURRENT_HIGHLIGHT, { remove: toList(currentRange) })
    ranges = new Map()
    currentRange = null
  }

  function findCurrentRange(): Range | null {
    const id = search!.currentMatch.value?.id
    return id ? (ranges.get(id) ?? null) : null
  }

  function reveal(match: SearchMatch): void {
    const container = scrollContainer.value
    if (!container) return
    revealMatch(container, match)
  }

  function editingTurnId(): string | null {
    return core.transcriptionEditor?.editingTurnId.value ?? null
  }

  // After the DOM update: the ranges are taken on the rendered text nodes,
  // which a changed turn or a turn leaving edit mode has just replaced.
  watch([search.matches, search.isVisible, editingTurnId], paintAll, {
    flush: "post",
  })
  watch(search.currentMatch, paintCurrent, { flush: "post" })

  // The search emits before the turns render (a new query, the track content
  // just loaded): reveal once they are.
  const offReveal = core.on("search:reveal", ({ match }) => {
    nextTick(() => reveal(match))
  })

  // Bringing the reader back to the current match when the panel mounts
  // (first load, back from another tab) is the search's own reveal, when its
  // field shows up again.
  onMounted(paintAll)

  onBeforeUnmount(() => {
    offReveal()
    erase()
  })
}

function toList(range: Range | null): Range[] {
  return range ? [range] : []
}

function revealMatch(container: HTMLElement, match: SearchMatch): void {
  const range = findTextRange(
    container,
    match.turnId,
    match.charStart,
    match.charEnd,
  )
  if (range && centerRangeInContainer(container, range, "instant")) {
    // Turns are laid out lazily (content-visibility: auto): the ones the jump
    // brings into view take their real height and can push the match off
    // centre. Centre it again on the settled layout.
    requestAnimationFrame(() =>
      centerRangeInContainer(container, range, "instant"),
    )
    return
  }
  container
    .querySelector(`[data-turn-id="${CSS.escape(match.turnId)}"]`)
    ?.scrollIntoView({ block: "center" })
}
