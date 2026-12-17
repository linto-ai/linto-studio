import type { Word } from "@linto-ai/transcript-ui-core"

export interface CharSpan {
  charStart: number
  charEnd: number
}

/** The start time of the first word overlapping each span — not the word
 *  holding its first character, a separator space for a query like " de".
 *  Undefined when no timed word overlaps it.
 *
 *  The spans come in text order, without overlap: one cursor walks the
 *  words once for all of them (looking each one up from the start would
 *  cost words × spans on a long turn). */
export function computeMatchTimes(
  words: readonly Word[],
  spans: readonly CharSpan[],
): (number | undefined)[] {
  let wordIndex = 0
  return spans.map(({ charStart, charEnd }) => {
    // A word ending before this span ends before the next ones too.
    while (
      wordIndex < words.length &&
      (words[wordIndex]!.charEnd ?? 0) <= charStart
    ) {
      wordIndex++
    }
    const word = words[wordIndex]
    const overlaps = word?.charStart != null && word.charStart < charEnd
    return overlaps ? word.startTime : undefined
  })
}
