import { describe, expect, it } from "bun:test"
import { utils } from "@linto-ai/transcript-ui-core"
import type { Turn } from "@linto-ai/transcript-ui-core"
import { findTurnMatches } from "../findTurnMatches"
import { normalizeForSearch } from "../normalizeForSearch"
import { computeSearchableText } from "../computeSearchableText"

function makeTurn(text: string, startTime?: number): Turn {
  return { id: "t1", speakerId: null, text, words: [], language: "fr", startTime }
}

function makeTimedTurn(text: string): Turn {
  // One second per word, from 10 s.
  const words = utils
    .wordsFromText("t1", text)
    .map((word, i) => ({ ...word, startTime: 10 + i, endTime: 11 + i }))
  return { id: "t1", speakerId: null, text: null, words, language: "fr", startTime: 10 }
}

function find(turn: Turn, query: string, limit = 100) {
  const needle = normalizeForSearch(query).text
  return findTurnMatches(turn, computeSearchableText(turn), needle, limit)
}

describe("findTurnMatches", () => {
  it("ids a match by its turn and start offset", () => {
    const [match] = find(makeTurn("la fin"), "fin")
    expect(match).toMatchObject({ id: "t1:3", turnId: "t1", charStart: 3, charEnd: 6 })
  })

  it("stops at the limit", () => {
    expect(find(makeTurn("a a a a"), "a", 2).map((m) => m.charStart)).toEqual([0, 2])
  })

  it("does not overlap matches", () => {
    expect(find(makeTurn("aaa"), "aa").map((m) => m.charStart)).toEqual([0])
  })

  it("maps decomposed accents back to their full source span", () => {
    // "e" + combining acute: the match covers both code units.
    const [match] = find(makeTurn("l'été"), "ete")
    expect(match).toMatchObject({ charStart: 2, charEnd: 7 })
  })

  it("times a match by its word, then by its turn, else null", () => {
    expect(find(makeTimedTurn("Le mot fin"), "fin")[0]!.time).toBe(12)
    expect(find(makeTurn("Le mot fin", 42), "fin")[0]!.time).toBe(42)
    expect(find(makeTurn("Le mot fin"), "fin")[0]!.time).toBeNull()
  })

  it("times a match starting on a space by the word that follows", () => {
    const [match] = find(makeTimedTurn("le budget de la commune"), " de")
    expect(match!.charStart).toBe(9)
    expect(match!.time).toBe(12)
  })

  it("finds whole syllables in scripts that NFD splits", () => {
    // Korean: "하" is not a prefix of "한" once recomposed.
    expect(find(makeTurn("한국"), "하")).toEqual([])
    expect(find(makeTurn("한국"), "한")[0]).toMatchObject({ charStart: 0, charEnd: 1 })
  })

  it("keeps the vowel signs of Indic scripts", () => {
    // Hindi: "कि" must not match the bare "क" of "का".
    expect(find(makeTurn("किताब का"), "कि").map((m) => m.charStart)).toEqual([0])
  })
})
