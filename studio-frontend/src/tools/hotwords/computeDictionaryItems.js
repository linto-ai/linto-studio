/**
 * The dictionaries a transcription can use, as the items of a selection list
 * (PopoverList, SelectField): the words as description. An empty one is left
 * out, it would change nothing to the transcription.
 * @param {{ _id: string, name: string, words: string[] }[]} dictionaries
 * @returns {{ id: string, name: string, description: string }[]}
 */
export function computeDictionaryItems(dictionaries) {
  return dictionaries
    .filter(({ words }) => words.length > 0)
    .map(({ _id, name, words }) => ({
      id: _id,
      name,
      description: words.join(", "),
    }))
}
