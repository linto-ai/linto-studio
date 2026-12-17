import type { NormalizedText } from "./normalizeForSearch"
import type { CharSpan } from "./computeMatchTimes"

/** The span of the original text a span of the folded text came from. A
 *  span ending inside a character that folds to several code units (an
 *  emoji) is widened to that whole character. */
export function mapFoldedSpanToSource(
  { sourceOffsets }: NormalizedText,
  foldedStart: number,
  foldedEnd: number,
): CharSpan {
  let end = foldedEnd
  while (sourceOffsets[end] === sourceOffsets[end - 1]) end++
  return { charStart: sourceOffsets[foldedStart]!, charEnd: sourceOffsets[end]! }
}
