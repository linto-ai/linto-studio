import { describe, expect, it } from "bun:test"
import { utils } from "@linto-ai/transcript-ui-core"
import type { Turn } from "@linto-ai/transcript-ui-core"
import { computeSearchableText } from "../computeSearchableText"

describe("computeSearchableText", () => {
  it("keeps the rendered text and its folded form", () => {
    const words = utils.wordsFromText("t1", "Un   Été")
    const turn: Turn = { id: "t1", speakerId: null, text: null, words, language: "fr" }

    const { plain, folded } = computeSearchableText(turn)

    expect(plain).toBe("Un Été")
    expect(folded.text).toBe("un ete")
    expect(folded.sourceOffsets).toHaveLength(plain.length + 1)
  })
})
