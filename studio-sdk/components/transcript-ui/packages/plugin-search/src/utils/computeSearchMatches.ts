import type { SearchMatch, Turn } from "@linto-ai/transcript-ui-core"
import { normalizeForSearch } from "./normalizeForSearch"
import { findTurnMatches } from "./findTurnMatches"
import {
  computeSearchableText,
  type SearchableText,
} from "./computeSearchableText"

export interface SearchResult {
  matches: SearchMatch[]
  /** More matches exist than `limit` let through. */
  isTruncated: boolean
}

/** The matches of `query` across the turns, in reading order, at most
 *  `limit` of them. Case and accent insensitive; a blank query matches
 *  nothing. `getSearchableText` lets a caller reuse the texts it already
 *  folded: only the query changes from one keystroke to the next. */
export function computeSearchMatches(
  turns: readonly Turn[],
  query: string,
  limit: number,
  getSearchableText: (turn: Turn) => SearchableText = computeSearchableText,
): SearchResult {
  const needle = normalizeForSearch(query).text
  if (needle.trim() === "") return { matches: [], isTruncated: false }

  const matches: SearchMatch[] = []
  for (const turn of turns) {
    // One more than the limit: finding it is what tells the list is cut.
    const remaining = limit + 1 - matches.length
    matches.push(
      ...findTurnMatches(turn, getSearchableText(turn), needle, remaining),
    )
    if (matches.length > limit) {
      return { matches: matches.slice(0, limit), isTruncated: true }
    }
  }
  return { matches, isTruncated: false }
}
