import type { SearchMatch } from "../core/types"
import { findTextRanges } from "./findTextRanges"

/** The DOM Range of each search match rendered under `container`, by match
 *  id. Matches of an unrendered turn, or of `skippedTurnId`, get none.
 *
 *  One pass over the DOM to find the rendered turns, then one walk per turn
 *  for all its matches — not a lookup and a walk per match. */
export function computeMatchRanges(
  container: ParentNode,
  matches: readonly SearchMatch[],
  skippedTurnId: string | null,
): Map<string, Range> {
  const textElements = new Map<string, Element>()
  for (const element of container.querySelectorAll("[data-turn-id] .turn-text")) {
    const turnId = element.closest<HTMLElement>("[data-turn-id]")?.dataset.turnId
    if (turnId) textElements.set(turnId, element)
  }

  const matchesByTurn = new Map<string, SearchMatch[]>()
  for (const match of matches) {
    if (match.turnId === skippedTurnId) continue
    const turnMatches = matchesByTurn.get(match.turnId)
    if (turnMatches) turnMatches.push(match)
    else matchesByTurn.set(match.turnId, [match])
  }

  const ranges = new Map<string, Range>()
  for (const [turnId, turnMatches] of matchesByTurn) {
    const element = textElements.get(turnId)
    if (!element) continue
    findTextRanges(element, turnMatches).forEach((range, i) => {
      if (range) ranges.set(turnMatches[i]!.id, range)
    })
  }
  return ranges
}
