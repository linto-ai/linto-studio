import { describe, expect, it } from "bun:test"
import { normalizeForSearch } from "../normalizeForSearch"

describe("normalizeForSearch", () => {
  it("folds case and accents", () => {
    expect(normalizeForSearch("Événement À Noël").text).toBe("evenement a noel")
  })

  it("maps every folded position back to the original offset", () => {
    const { text, sourceOffsets } = normalizeForSearch("Été")
    expect(text).toBe("ete")
    expect(sourceOffsets).toEqual([0, 1, 2, 3])
  })

  it("keeps decomposed accents inside the character they belong to", () => {
    // "e" + combining acute, then "t": the mark folds to nothing.
    const { text, sourceOffsets } = normalizeForSearch("ét")
    expect(text).toBe("et")
    expect(sourceOffsets).toEqual([0, 2, 3])
  })

  it("steps over surrogate pairs as one character", () => {
    const { text, sourceOffsets } = normalizeForSearch("a😀b")
    expect(text).toBe("a😀b")
    expect(sourceOffsets).toEqual([0, 1, 1, 3, 4])
  })

  it("handles the empty string", () => {
    expect(normalizeForSearch("")).toEqual({ text: "", sourceOffsets: [0] })
  })
})
