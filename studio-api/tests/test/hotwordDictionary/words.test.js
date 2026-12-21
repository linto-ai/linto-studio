const {
  sanitizeWords,
  withoutKnownWords,
  mergeDictionaries,
  MAX_WORD_LENGTH,
  MAX_WORDS_PER_TRANSCRIPTION,
} = require(`${process.cwd()}/lib/dao/hotwordDictionary/words`)

function numbered(count, prefix = "word") {
  return Array.from({ length: count }, (_, index) => `${prefix}${index}`)
}

describe("sanitizeWords", () => {
  it("trims the words, keeps the phrases and drops the empty ones", () => {
    expect(sanitizeWords(["  LinTO ", "Au   revoir", "", "   "])).toEqual([
      "LinTO",
      "Au revoir",
    ])
  })

  it("drops the duplicates whatever the case, keeping the first spelling", () => {
    expect(sanitizeWords(["LinTO", "linto", "LINAGORA"])).toEqual([
      "LinTO",
      "LINAGORA",
    ])
  })

  it("refuses what is not a list of strings", () => {
    expect(sanitizeWords("LinTO")).toBeNull()
    expect(sanitizeWords(undefined)).toBeNull()
    expect(sanitizeWords(["LinTO", 3])).toBeNull()
  })

  it("refuses a word holding a comma", () => {
    expect(sanitizeWords(["LinTO, LINAGORA"])).toBeNull()
  })

  it("refuses a word that is too long", () => {
    expect(sanitizeWords(["a".repeat(MAX_WORD_LENGTH)])).toHaveLength(1)
    expect(sanitizeWords(["a".repeat(MAX_WORD_LENGTH + 1)])).toBeNull()
  })

  it("accepts an empty list", () => {
    expect(sanitizeWords([])).toEqual([])
  })
})

describe("withoutKnownWords", () => {
  it("keeps the new words only, whatever the case and accents", () => {
    expect(
      withoutKnownWords(["linto", "Twake", "école"], ["LinTO", "École"]),
    ).toEqual(["Twake"])
  })
})

describe("mergeDictionaries", () => {
  it("joins the words of the dictionaries in order, without duplicates", () => {
    expect(
      mergeDictionaries([
        { words: ["LinTO", "LINAGORA"] },
        { words: ["linto", "Twake"] },
        {},
      ]),
    ).toEqual(["LinTO", "LINAGORA", "Twake"])
  })

  it("keeps the first words when there are too many", () => {
    const merged = mergeDictionaries([
      { words: numbered(MAX_WORDS_PER_TRANSCRIPTION - 1, "a") },
      { words: numbered(5, "b") },
    ])
    expect(merged).toHaveLength(MAX_WORDS_PER_TRANSCRIPTION)
    expect(merged[0]).toBe("a0")
    expect(merged.at(-1)).toBe("b0")
  })

  it("returns no word without dictionary", () => {
    expect(mergeDictionaries([])).toEqual([])
  })
})
