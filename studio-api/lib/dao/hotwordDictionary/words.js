const MAX_WORD_LENGTH = 60
// Cap of the merged list sent with one transcription
const MAX_WORDS_PER_TRANSCRIPTION = 200

function withoutDuplicates(words) {
  const seen = new Set()
  return words.filter((word) => {
    const key = word.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Null when invalid. A word holds no comma: the engines split hotwords on it.
function sanitizeWords(words) {
  if (!Array.isArray(words)) return null
  if (words.some((word) => typeof word !== "string")) return null

  const cleaned = words
    .map((word) => word.trim().replace(/\s+/g, " "))
    .filter((word) => word !== "")
  const isInvalid = cleaned.some(
    (word) => word.includes(",") || word.length > MAX_WORD_LENGTH,
  )
  if (isInvalid) return null

  return withoutDuplicates(cleaned)
}

// The words not in the known ones yet, whatever the case
function withoutKnownWords(words, knownWords) {
  const known = new Set(knownWords.map((word) => word.toLowerCase()))
  return words.filter((word) => !known.has(word.toLowerCase()))
}

function mergeDictionaries(dictionaries) {
  const words = dictionaries.flatMap((dictionary) => dictionary.words || [])
  return withoutDuplicates(words).slice(0, MAX_WORDS_PER_TRANSCRIPTION)
}

module.exports = {
  MAX_WORD_LENGTH,
  MAX_WORDS_PER_TRANSCRIPTION,
  sanitizeWords,
  withoutKnownWords,
  mergeDictionaries,
}
