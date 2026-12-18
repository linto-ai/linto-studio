export interface NormalizedText {
  /** Lower-cased, Latin accents stripped. */
  text: string
  /** For each position of `text` (and one past its end), the offset in the
   *  original string of the character it came from. Folding can change the
   *  length (a decomposed "é" is two code units, folded into one "e"), so a
   *  match found in `text` is mapped back through this table. */
  sourceOffsets: number[]
}

// The combining diacritics of Latin scripts (acute, grave, cedilla…), as
// NFD splits them off their letter. Other marks are part of the letter in
// their script (Indic vowel signs, Thai vowels) and are kept.
const LATIN_DIACRITICS = /[̀-ͯ]/g

/** Folds a text for a case and accent insensitive comparison ("Événement"
 *  and "evenement" fold alike), keeping the way back to the original
 *  offsets. */
export function normalizeForSearch(text: string): NormalizedText {
  let folded = ""
  const sourceOffsets: number[] = []
  let offset = 0
  for (const char of text) {
    // ASCII has no accent: the normalisations, costly, are skipped for most
    // of a French or English text. Otherwise lower-cased first ("İ" becomes
    // "i" + a dot above, stripped next), then recomposed: a Hangul syllable
    // split into jamo by NFD is one again.
    const foldedChar =
      char.charCodeAt(0) < 0x80
        ? char.toLowerCase()
        : char
            .toLowerCase()
            .normalize("NFD")
            .replace(LATIN_DIACRITICS, "")
            .normalize("NFC")
    for (let i = 0; i < foldedChar.length; i++) sourceOffsets.push(offset)
    folded += foldedChar
    offset += char.length
  }
  sourceOffsets.push(offset)
  return { text: folded, sourceOffsets }
}
