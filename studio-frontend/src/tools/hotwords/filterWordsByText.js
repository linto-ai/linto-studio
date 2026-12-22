import { normalizeSearchText } from "../normalizeSearchText.js"
import { parseHotwords } from "../parseHotwords.js"

/**
 * Words matching a search, whatever the case and accents. With commas, the
 * text holds several searches: a word matches any of them.
 * @param {string[]} words
 * @param {string} text
 * @returns {string[]}
 */
export function filterWordsByText(words, text) {
  const searches = parseHotwords(text).map(normalizeSearchText)
  if (searches.length === 0) return words
  return words.filter((word) => {
    const normalizedWord = normalizeSearchText(word)
    return searches.some((search) => normalizedWord.includes(search))
  })
}
