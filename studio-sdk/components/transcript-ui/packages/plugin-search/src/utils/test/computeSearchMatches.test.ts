import { describe, expect, it } from "bun:test"
import { utils } from "@linto-ai/transcript-ui-core"
import type { Turn } from "@linto-ai/transcript-ui-core"
import { computeSearchMatches } from "../computeSearchMatches"

function makeTurn(id: string, text: string, startTime?: number): Turn {
  return { id, speakerId: null, text, words: [], language: "fr", startTime }
}

function makeTimedTurn(id: string, text: string): Turn {
  // One second per word, from 10 s.
  const words = utils
    .wordsFromText(id, text)
    .map((word, i) => ({ ...word, startTime: 10 + i, endTime: 11 + i }))
  return { id, speakerId: null, text: null, words, language: "fr", startTime: 10 }
}

describe("computeSearchMatches", () => {
  it("finds every occurrence, inside words, across turns, in reading order", () => {
    const turns = [
      makeTurn("t1", "Comment atteindre ces fins? Le mot fin."),
      makeTurn("t2", "La fin de vie."),
    ]
    const { matches, isTruncated } = computeSearchMatches(turns, "fin", 10)

    expect(isTruncated).toBe(false)
    expect(matches.map((m) => [m.turnId, m.charStart, m.charEnd])).toEqual([
      ["t1", 22, 25],
      ["t1", 35, 38],
      ["t2", 3, 6],
    ])
    expect(matches[0]!.id).toBe("t1:22")
  })

  it("ignores case and accents, and reports offsets in the original text", () => {
    const turns = [makeTurn("t1", "Un ÉVÉNEMENT rare")]
    const [match] = computeSearchMatches(turns, "evenement", 10).matches

    expect(match).toMatchObject({ charStart: 3, charEnd: 12 })
    expect(match!.excerpt.match).toBe("ÉVÉNEMENT")
  })

  it("matches nothing for a blank query", () => {
    const turns = [makeTurn("t1", "a b c")]
    expect(computeSearchMatches(turns, "", 10).matches).toEqual([])
    expect(computeSearchMatches(turns, "   ", 10).matches).toEqual([])
  })

  it("does not overlap matches", () => {
    const turns = [makeTurn("t1", "aaaa")]
    const { matches } = computeSearchMatches(turns, "aa", 10)
    expect(matches.map((m) => m.charStart)).toEqual([0, 2])
  })

  it("stops at the limit and says so", () => {
    const turns = [makeTurn("t1", "a a a"), makeTurn("t2", "a a")]
    const { matches, isTruncated } = computeSearchMatches(turns, "a", 4)
    expect(matches).toHaveLength(4)
    expect(isTruncated).toBe(true)
  })

  it("is not truncated when the limit is exactly reached", () => {
    const turns = [makeTurn("t1", "a a")]
    expect(computeSearchMatches(turns, "a", 2).isTruncated).toBe(false)
  })

  it("times a match by its word, falling back to the turn, then to null", () => {
    const timed = makeTimedTurn("t1", "Le mot fin")
    expect(computeSearchMatches([timed], "fin", 10).matches[0]!.time).toBe(12)

    const textOnly = makeTurn("t2", "Le mot fin", 42)
    expect(computeSearchMatches([textOnly], "fin", 10).matches[0]!.time).toBe(42)

    const untimed = makeTurn("t3", "Le mot fin")
    expect(computeSearchMatches([untimed], "fin", 10).matches[0]!.time).toBeNull()
  })

  it("searches the words of a turn joined by single spaces", () => {
    const turn = makeTimedTurn("t1", "le   mot")
    const [match] = computeSearchMatches([turn], "le mot", 10).matches
    expect(match).toMatchObject({ charStart: 0, charEnd: 6 })
  })
})
