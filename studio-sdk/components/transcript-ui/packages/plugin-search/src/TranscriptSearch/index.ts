import { computed, effectScope, ref, watch } from "vue"
import type { ComputedRef, EffectScope, Ref } from "vue"
import type {
  Core,
  SearchMatch,
  SearchPluginApi,
  Turn,
} from "@linto-ai/transcript-ui-core"
import {
  computeSearchMatches,
  type SearchResult,
} from "../utils/computeSearchMatches"
import {
  computeSearchableText,
  type SearchableText,
} from "../utils/computeSearchableText"

// Beyond this a query is too common to browse: the list stops there and the
// count reads "999+".
const MAX_MATCHES = 999

/** Search state for the displayed track: the query, its matches and the
 *  current one. The matches follow the turns (edits, track switches) on
 *  their own — they are computed, never pushed. */
export class TranscriptSearch implements SearchPluginApi {
  readonly query: Ref<string>
  readonly matches: ComputedRef<SearchMatch[]>
  readonly isTruncated: ComputedRef<boolean>
  readonly currentIndex: ComputedRef<number>
  readonly currentMatch: ComputedRef<SearchMatch | null>
  readonly isVisible = ref(false)

  #core: Core
  #scope: EffectScope
  #offTrackChange: () => void
  /** The match the reader is on, by id: it keeps its place when an edit
   *  adds or removes matches before it. */
  #selectedId = ref<string | null>(null)
  /** Its index when selected: the fallback once the match itself is gone
   *  (its text was edited away). */
  #selectedIndex = ref(0)
  /** An initial query whose matches are not there yet (the track content
   *  is still loading): reveal the first one when it arrives. */
  #revealWhenMatchesArrive: boolean
  /** Each turn's text, folded once: a keystroke only changes the query.
   *  Keyed by the turn object, which the store replaces on every change, so
   *  an edited turn is folded again and a dropped one is let go. */
  #searchableTexts = new WeakMap<Turn, SearchableText>()

  constructor(core: Core, initialQuery: string) {
    this.#core = core
    this.query = ref(initialQuery)
    this.#scope = effectScope(true)

    const result = computed<SearchResult>(() =>
      computeSearchMatches(
        computeDisplayedTurns(core),
        this.query.value,
        MAX_MATCHES,
        (turn) => this.#getSearchableText(turn),
      ),
    )
    this.matches = computed(() => result.value.matches)
    this.isTruncated = computed(() => result.value.isTruncated)
    this.currentIndex = computed(() => this.#computeCurrentIndex())
    this.currentMatch = computed(
      () => this.matches.value[this.currentIndex.value] ?? null,
    )

    this.#revealWhenMatchesArrive =
      initialQuery.trim() !== "" && this.matches.value.length === 0
    this.#scope.run(() => {
      watch(
        () => this.matches.value.length > 0,
        (hasMatches) => this.#revealFirstArrivedMatch(hasMatches),
      )
    })

    // Another track has other matches: the position in the old list means
    // nothing there.
    this.#offTrackChange = core.on("activeTrack:change", () => {
      this.#selectFirst()
    })
  }

  setQuery(query: string): void {
    if (query === this.query.value) return
    this.query.value = query
    this.#selectFirst()
    this.#revealWhenMatchesArrive = false
    this.#revealCurrent()
  }

  select(index: number): void {
    const match = this.matches.value[index]
    if (!match) return
    this.#selectedId.value = match.id
    this.#selectedIndex.value = index
    this.#cueAudio(match)
    this.#revealCurrent()
  }

  next(): void {
    const count = this.matches.value.length
    if (count === 0) return
    this.select((this.currentIndex.value + 1) % count)
  }

  previous(): void {
    const count = this.matches.value.length
    if (count === 0) return
    this.select((this.currentIndex.value - 1 + count) % count)
  }

  clear(): void {
    this.setQuery("")
  }

  // Showing up again (first load, back from another tab, the transcription
  // panel remounted at the top of the track): bring the reader back to the
  // current match.
  setVisible(visible: boolean): void {
    if (visible === this.isVisible.value) return
    this.isVisible.value = visible
    if (visible) this.#revealCurrent()
  }

  destroy(): void {
    this.#scope.stop()
    this.#offTrackChange()
  }

  #getSearchableText(turn: Turn): SearchableText {
    let text = this.#searchableTexts.get(turn)
    if (!text) {
      text = computeSearchableText(turn)
      this.#searchableTexts.set(turn, text)
    }
    return text
  }

  #computeCurrentIndex(): number {
    const matches = this.matches.value
    const id = this.#selectedId.value
    const index = id === null ? -1 : matches.findIndex((m) => m.id === id)
    if (index !== -1) return index
    return Math.min(this.#selectedIndex.value, Math.max(0, matches.length - 1))
  }

  #selectFirst(): void {
    this.#selectedId.value = null
    this.#selectedIndex.value = 0
  }

  #revealFirstArrivedMatch(hasMatches: boolean): void {
    if (!hasMatches || !this.#revealWhenMatchesArrive) return
    this.#revealWhenMatchesArrive = false
    this.#revealCurrent()
  }

  #revealCurrent(): void {
    const match = this.currentMatch.value
    if (match) this.#core.emit("search:reveal", { match })
  }

  // Same gesture as clicking a word: cue the audio there, paused.
  #cueAudio(match: SearchMatch): void {
    const audio = this.#core.audio
    if (!audio || match.time === null) return
    audio.seekTo(match.time)
    audio.pause()
  }
}

function computeDisplayedTurns(core: Core): readonly Turn[] {
  return core.activeChannel.value?.activeTranslation.value.turns.value ?? []
}
