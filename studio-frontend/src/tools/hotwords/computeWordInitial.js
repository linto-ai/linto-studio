import { normalizeSearchText } from "../normalizeSearchText.js"

// Initial of the words starting with a digit or a symbol
const OTHER_INITIAL = "#"

/**
 * Letter a word is filed under, without accent: "É" gives "E".
 * @param {string} word
 * @returns {string}
 */
export function computeWordInitial(word) {
  const [firstCharacter = ""] = normalizeSearchText(word)
  if (!/\p{L}/u.test(firstCharacter)) return OTHER_INITIAL
  return firstCharacter.toUpperCase()
}
