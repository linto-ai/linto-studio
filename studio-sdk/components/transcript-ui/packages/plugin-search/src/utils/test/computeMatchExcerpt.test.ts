import { describe, expect, it } from "bun:test"
import { computeMatchExcerpt } from "../computeMatchExcerpt"

describe("computeMatchExcerpt", () => {
  it("keeps a short text whole", () => {
    const text = "Le mot fin, en français"
    expect(computeMatchExcerpt(text, 7, 10)).toEqual({
      before: "Le mot ",
      match: "fin",
      after: ", en français",
    })
  })

  it("cuts long sides back to whole words, marked by an ellipsis", () => {
    const text =
      "Comment peut-on atteindre ces fins? Le mot fin, F-I-N, en français, a deux sens que tout paraît séparé"
    const start = text.indexOf("fin,")
    const excerpt = computeMatchExcerpt(text, start, start + 3)

    expect(excerpt.match).toBe("fin")
    expect(excerpt.before).toBe("…atteindre ces fins? Le mot ")
    expect(excerpt.after).toBe(", F-I-N, en français, a deux…")
  })

  it("keeps the original casing and accents of the match", () => {
    expect(computeMatchExcerpt("Un Événement", 3, 12).match).toBe("Événement")
  })
})
