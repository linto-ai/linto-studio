import type { SearchMatch, Turn } from "@linto-ai/transcript-ui-core"
import type { SearchableText } from "./computeSearchableText"
import { computeMatchExcerpt } from "./computeMatchExcerpt"
import { computeMatchTimes, type CharSpan } from "./computeMatchTimes"
import { mapFoldedSpanToSource } from "./mapFoldedSpanToSource"

/** The first `limit` occurrences of `needle` (already folded by
 *  normalizeForSearch) in the turn's text, without overlap — "aa" is found
 *  once in "aaa", like the browser's find in page. */
export function findTurnMatches(
  turn: Turn,
  { plain, folded }: SearchableText,
  needle: string,
  limit: number,
): SearchMatch[] {
  const spans: CharSpan[] = []
  let at = folded.text.indexOf(needle)
  while (at !== -1 && spans.length < limit) {
    spans.push(mapFoldedSpanToSource(folded, at, at + needle.length))
    at = folded.text.indexOf(needle, at + needle.length)
  }

  const times = computeMatchTimes(turn.words, spans)
  return spans.map(({ charStart, charEnd }, i) => ({
    id: `${turn.id}:${charStart}`,
    turnId: turn.id,
    charStart,
    charEnd,
    time: times[i] ?? turn.startTime ?? null,
    excerpt: computeMatchExcerpt(plain, charStart, charEnd),
  }))
}
