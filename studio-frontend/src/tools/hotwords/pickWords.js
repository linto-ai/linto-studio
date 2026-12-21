/**
 * The words among the wanted ones, whatever the case, in their own spelling.
 * @param {string[]} words
 * @param {string[]} wantedWords
 * @returns {string[]}
 */
export function pickWords(words, wantedWords) {
  const wanted = new Set(wantedWords.map((word) => word.toLowerCase()))
  return words.filter((word) => wanted.has(word.toLowerCase()))
}
