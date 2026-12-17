import { describe, expect, it } from "bun:test"
import { utils } from "@linto-ai/transcript-ui-core"
import { computeMatchTimes } from "../computeMatchTimes"

// "le budget de la commune": le[0,2[ budget[3,9[ de[10,12[ la[13,15[
// commune[16,23[, one second per word from 10 s.
const WORDS = utils
  .wordsFromText("t1", "le budget de la commune")
  .map((word, i) => ({ ...word, startTime: 10 + i, endTime: 11 + i }))

describe("computeMatchTimes", () => {
  it("times each span by the word it starts in", () => {
    const spans = [
      { charStart: 3, charEnd: 9 },
      { charStart: 16, charEnd: 23 },
    ]
    expect(computeMatchTimes(WORDS, spans)).toEqual([11, 14])
  })

  it("times a span starting on a space by the word that follows", () => {
    expect(computeMatchTimes(WORDS, [{ charStart: 9, charEnd: 12 }])).toEqual([12])
  })

  it("times two spans inside the same word alike", () => {
    const spans = [
      { charStart: 16, charEnd: 18 },
      { charStart: 19, charEnd: 21 },
    ]
    expect(computeMatchTimes(WORDS, spans)).toEqual([14, 14])
  })

  it("leaves a span past the timed words undefined", () => {
    expect(computeMatchTimes(WORDS, [{ charStart: 30, charEnd: 32 }])).toEqual([
      undefined,
    ])
    expect(computeMatchTimes([], [{ charStart: 0, charEnd: 2 }])).toEqual([undefined])
  })

  it("skips words without offsets or times", () => {
    const words = [{ id: "x", text: "le" }, ...WORDS.slice(1)]
    expect(computeMatchTimes(words, [{ charStart: 3, charEnd: 9 }])).toEqual([11])
  })
})
