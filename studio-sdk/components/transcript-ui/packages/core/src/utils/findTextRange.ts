import { findTextRanges } from "./findTextRanges"

/** A character range of a rendered turn's text, as a DOM Range — the anchor
 *  of follow-playback scrolling and of a search match being revealed.
 *  `root` is the editor DOM or any container holding the rendered turns.
 *  Null when the turn is not rendered, or when the offsets run past its
 *  text (an edit in flight). */
export function findTextRange(
  root: ParentNode,
  turnId: string,
  charStart: number,
  charEnd: number,
): Range | null {
  const container = root.querySelector(
    `[data-turn-id="${cssEscape(turnId)}"] .turn-text`,
  )
  if (!container) return null
  return findTextRanges(container, [{ charStart, charEnd }])[0] ?? null
}

function cssEscape(value: string): string {
  return typeof CSS !== "undefined" && CSS.escape
    ? CSS.escape(value)
    : value.replace(/["\\]/g, "\\$&")
}
