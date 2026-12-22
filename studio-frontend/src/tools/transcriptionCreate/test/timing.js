import test from "ava"
import { isLiveRequested } from "../isLiveRequested.js"
import { isOfflineRequested } from "../isOfflineRequested.js"
import { computeDefaultTiming } from "../computeDefaultTiming.js"
import { computeTimingAvailability } from "../computeTimingAvailability.js"
import { catalog } from "./helpers/fixtures.js"

test("a file is only transcribed at the end, whatever the timing says", (t) => {
  const draft = { source: "file", timing: "both" }
  t.false(isLiveRequested(draft))
  t.true(isOfflineRequested(draft))
})

test("a recording follows its timing", (t) => {
  const recording = (timing) => ({ source: "microphone", timing })
  t.true(isLiveRequested(recording("live")))
  t.false(isOfflineRequested(recording("live")))
  t.false(isLiveRequested(recording("offline")))
  t.true(isOfflineRequested(recording("offline")))
  t.true(isLiveRequested(recording("both")))
  t.true(isOfflineRequested(recording("both")))
})

test("profiles and services: both timings are available", (t) => {
  t.deepEqual(computeTimingAvailability(0, catalog), {
    live: true,
    offline: true,
  })
})

test("no profile: no live", (t) => {
  t.deepEqual(computeTimingAvailability(0, { ...catalog, profiles: [] }), {
    live: false,
    offline: true,
  })
})

test("no service: only live", (t) => {
  t.deepEqual(computeTimingAvailability(0, { ...catalog, services: [] }), {
    live: true,
    offline: false,
  })
})

test("engines under the security level don't count", (t) => {
  const lowLevelCatalog = {
    ...catalog,
    profiles: [{ meta: { securityLevel: 0 }, config: {} }],
  }
  t.false(computeTimingAvailability(2, lowLevelCatalog).live)
})

test("the default timing is both when possible, else what is available", (t) => {
  t.is(computeDefaultTiming({ live: true, offline: true }), "both")
  t.is(computeDefaultTiming({ live: false, offline: true }), "offline")
  t.is(computeDefaultTiming({ live: true, offline: false }), "live")
  t.is(computeDefaultTiming({ live: false, offline: false }), "both")
})
