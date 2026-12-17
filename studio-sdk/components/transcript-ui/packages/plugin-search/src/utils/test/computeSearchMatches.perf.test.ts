import { describe, expect, it } from "bun:test"
import { utils } from "@linto-ai/transcript-ui-core"
import type { Turn } from "@linto-ai/transcript-ui-core"
import { computeSearchMatches } from "../computeSearchMatches"

// A transcript without diarization is one long turn: the search must stay
// linear in it. Before the fix, "e" in 40k words took about 1.4 s.
const VOCABULARY = "le budget de la commune est voté chaque année par le conseil".split(" ")

function makeLongTurn(wordCount: number): Turn {
  const text = Array.from({ length: wordCount }, (_, i) => VOCABULARY[i % VOCABULARY.length]).join(" ")
  const words = utils
    .wordsFromText("t1", text)
    .map((word, i) => ({ ...word, startTime: i, endTime: i + 1 }))
  return { id: "t1", speakerId: null, text: null, words, language: "fr" }
}

describe("computeSearchMatches performance", () => {
  it("stays fast on a 40k-word turn with a very common query", () => {
    const turns = [makeLongTurn(40_000)]
    computeSearchMatches(turns, "warmup", 999)

    const start = performance.now()
    const { matches, isTruncated } = computeSearchMatches(turns, "e", 999)
    const elapsed = performance.now() - start

    expect(matches).toHaveLength(999)
    expect(isTruncated).toBe(true)
    // Generous bound, far from the quadratic behaviour, safe on a slow CI.
    expect(elapsed).toBeLessThan(200)
  })
})
