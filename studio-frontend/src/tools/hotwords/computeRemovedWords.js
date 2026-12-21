/**
 * Words removed from a dictionary since it is open, after one more change of
 * its words. A word back in the dictionary, whatever its case, leaves the list.
 * @param {string[]} removedWords before the change
 * @param {string[]} previousWords
 * @param {string[]} words
 * @returns {string[]}
 */
export function computeRemovedWords(removedWords, previousWords, words) {
  const presentWords = new Set(words.map((word) => word.toLowerCase()))
  return [...new Set([...removedWords, ...previousWords])].filter(
    (word) => !presentWords.has(word.toLowerCase()),
  )
}
