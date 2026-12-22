/**
 * The dictionaries a transcription can use, as the items of a selection list
 * (PopoverList, SelectField): the words as description. An empty one is left
 * out, it would change nothing to the transcription. The favorite is locked:
 * the API adds it to every transcription, chosen or not.
 * @param {{ _id: string, name: string, words: string[], favorite?: boolean }[]} dictionaries
 * @returns {{ id: string, name: string, description: string, locked: boolean }[]}
 */
export function computeDictionaryItems(dictionaries) {
  return dictionaries
    .filter(({ words }) => words.length > 0)
    .map(({ _id, name, words, favorite }) => ({
      id: _id,
      name,
      description: words.join(", "),
      locked: favorite === true,
    }))
}
