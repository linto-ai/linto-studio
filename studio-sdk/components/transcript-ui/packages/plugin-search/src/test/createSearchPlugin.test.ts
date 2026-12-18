import { describe, expect, it } from "bun:test"
import { nextTick } from "vue"
import { createCore } from "@linto-ai/transcript-ui-core"
import type { Core, SearchMatch, Turn } from "@linto-ai/transcript-ui-core"
import { createSearchPlugin } from "../index"

function makeTurn(id: string, text: string, startTime?: number): Turn {
  return { id, speakerId: null, text, words: [], language: "fr", startTime }
}

function setTurns(core: Core, turns: Turn[]): void {
  core.setDocument({
    title: "test",
    speakers: new Map(),
    channels: [
      {
        id: "ch-1",
        name: "channel 1",
        duration: 60,
        translations: [{ id: "tr-1", languages: ["fr"], isSource: true, turns }],
      },
    ],
  })
}

const TURNS = [
  makeTurn("t1", "la fin et la fin", 1),
  makeTurn("t2", "une autre fin", 5),
]

function recordReveals(core: Core): SearchMatch[] {
  const revealed: SearchMatch[] = []
  core.on("search:reveal", ({ match }) => revealed.push(match))
  return revealed
}

function makeSearchCore(query?: string): Core {
  const core = createCore()
  setTurns(core, TURNS)
  core.use(createSearchPlugin({ query }))
  return core
}

describe("createSearchPlugin", () => {
  it("exposes an empty search by default", () => {
    const core = makeSearchCore()
    expect(core.search!.query.value).toBe("")
    expect(core.search!.matches.value).toEqual([])
    expect(core.search!.currentMatch.value).toBeNull()
  })

  it("finds the matches of the query and reveals the first one", () => {
    const core = makeSearchCore()
    const revealed = recordReveals(core)

    core.search!.setQuery("fin")

    expect(core.search!.matches.value).toHaveLength(3)
    expect(core.search!.currentIndex.value).toBe(0)
    expect(revealed.map((m) => m.id)).toEqual(["t1:3"])
  })

  it("steps through the matches, wrapping around both ways", () => {
    const core = makeSearchCore("fin")
    const search = core.search!

    search.next()
    search.next()
    expect(search.currentMatch.value!.turnId).toBe("t2")
    search.next()
    expect(search.currentIndex.value).toBe(0)
    search.previous()
    expect(search.currentIndex.value).toBe(2)
  })

  it("cues the audio on the selected match, paused", () => {
    const core = makeSearchCore("fin")
    const calls: string[] = []
    core.audio = {
      seekTo: (time: number) => calls.push(`seek ${time}`),
      pause: () => calls.push("pause"),
    } as unknown as Core["audio"]

    core.search!.select(2)

    expect(calls).toEqual(["seek 5", "pause"])
  })

  it("does not cue the audio while typing a query", () => {
    const core = makeSearchCore()
    const calls: string[] = []
    core.audio = {
      seekTo: () => calls.push("seek"),
      pause: () => calls.push("pause"),
    } as unknown as Core["audio"]

    core.search!.setQuery("fin")

    expect(calls).toEqual([])
  })

  it("ignores a selection out of the list", () => {
    const core = makeSearchCore("fin")
    core.search!.select(1)
    core.search!.select(7)
    expect(core.search!.currentIndex.value).toBe(1)
  })

  it("follows the current match by identity, not by index", () => {
    const core = makeSearchCore("fin")
    core.search!.select(2) // "une autre fin" in t2

    setTurns(core, [makeTurn("t1", "la fin", 1), TURNS[1]!])

    expect(core.search!.currentIndex.value).toBe(1)
    expect(core.search!.currentMatch.value!.turnId).toBe("t2")
  })

  it("is hidden until the panel shows it, and reveals the current match then", () => {
    const core = makeSearchCore("fin")
    const revealed = recordReveals(core)
    expect(core.search!.isVisible.value).toBe(false)

    core.search!.setVisible(true)
    core.search!.setVisible(true)

    expect(core.search!.isVisible.value).toBe(true)
    expect(revealed.map((m) => m.id)).toEqual(["t1:3"])

    core.search!.setVisible(false)
    expect(core.search!.isVisible.value).toBe(false)
    expect(revealed).toHaveLength(1)
  })

  it("keeps the current index within the list when it shrinks", () => {
    const core = makeSearchCore("fin")
    core.search!.select(2)

    setTurns(core, [makeTurn("t1", "la fin")])

    expect(core.search!.currentIndex.value).toBe(0)
    expect(core.search!.currentMatch.value!.turnId).toBe("t1")
  })

  it("reveals the first match of an initial query once the turns arrive", async () => {
    const core = createCore()
    core.use(createSearchPlugin({ query: "fin" }))
    const revealed = recordReveals(core)

    setTurns(core, TURNS)
    await nextTick()

    expect(revealed.map((m) => m.id)).toEqual(["t1:3"])
  })

  it("clears the query", () => {
    const core = makeSearchCore("fin")
    core.search!.clear()
    expect(core.search!.query.value).toBe("")
    expect(core.search!.matches.value).toEqual([])
  })

  it("clears core.search on uninstall", () => {
    const core = makeSearchCore("fin")
    core.destroy()
    expect(core.search).toBeUndefined()
  })
})
