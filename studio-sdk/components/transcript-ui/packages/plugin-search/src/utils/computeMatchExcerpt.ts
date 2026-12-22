import type { SearchMatch } from "@linto-ai/transcript-ui-core"

// Characters of context kept on each side of the match, before cutting back
// to a word boundary.
const CONTEXT_LENGTH = 30

/** The match with a few words around it, as listed in the search results.
 *  A side cut short starts or ends with "…" on a whole word. */
export function computeMatchExcerpt(
  text: string,
  charStart: number,
  charEnd: number,
): SearchMatch["excerpt"] {
  const beforeStart = charStart - CONTEXT_LENGTH
  let before = text.slice(Math.max(0, beforeStart), charStart)
  if (beforeStart > 0) {
    const firstSpace = before.indexOf(" ")
    before = `…${firstSpace === -1 ? before : before.slice(firstSpace + 1)}`
  }

  const afterEnd = charEnd + CONTEXT_LENGTH
  let after = text.slice(charEnd, afterEnd)
  if (afterEnd < text.length) {
    const lastSpace = after.lastIndexOf(" ")
    after = `${lastSpace <= 0 ? after : after.slice(0, lastSpace)}…`
  }

  return { before, match: text.slice(charStart, charEnd), after }
}
