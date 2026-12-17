import { describe, expect, it } from "bun:test"
import { mapFoldedSpanToSource } from "../mapFoldedSpanToSource"
import { normalizeForSearch } from "../normalizeForSearch"

describe("mapFoldedSpanToSource", () => {
  it("keeps the offsets of a text that folds one to one", () => {
    const folded = normalizeForSearch("La fin")
    expect(mapFoldedSpanToSource(folded, 3, 6)).toEqual({ charStart: 3, charEnd: 6 })
  })

  it("includes the accents folded away", () => {
    // "e" + combining acute + "t": "et" once folded.
    const folded = normalizeForSearch("ét")
    expect(mapFoldedSpanToSource(folded, 0, 1)).toEqual({ charStart: 0, charEnd: 2 })
  })

  it("widens a span ending inside a character to the whole character", () => {
    // The emoji is two code units, both from source offset 1.
    const folded = normalizeForSearch("a😀b")
    expect(mapFoldedSpanToSource(folded, 0, 2)).toEqual({ charStart: 0, charEnd: 3 })
  })
})
