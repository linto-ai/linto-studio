import { computeWordInitial } from "./computeWordInitial.js"

/**
 * Words in alphabetical order, under the letter they are filed under.
 * @param {string[]} words
 * @param {string} locale
 * @returns {{ initial: string, words: string[] }[]}
 */
export function groupWordsByInitial(words, locale) {
  const groups = new Map()
  for (const word of [...words].sort(new Intl.Collator(locale).compare)) {
    const initial = computeWordInitial(word)
    groups.set(initial, [...(groups.get(initial) ?? []), word])
  }
  return [...groups].map(([initial, words]) => ({ initial, words }))
}
