import test from "ava"
import {
  acceptsBackends,
  hasBackendErrors,
  nextBackendName,
  parseCapacity,
  validateBackends,
  withBackends,
} from "../transcriberProfileBackends.js"

const backend = (name, endpoint = "ws://gpu:8000", extra = {}) => ({
  name,
  endpoint,
  ...extra,
})

test("only voxstral and openai_streaming accept backends", (t) => {
  t.true(acceptsBackends("voxstral"))
  t.true(acceptsBackends("openai_streaming"))
  t.false(acceptsBackends("linto"))
  t.false(acceptsBackends("microsoft"))
})

test("a valid list has no error", (t) => {
  const backends = [
    backend("voxtral-1", "ws://gpu1:8000", { capacity: 4 }),
    backend("voxtral_2.b", "ws://gpu2:8000"),
  ]
  t.deepEqual(validateBackends(backends), [{}, {}])
})

test("name is required, matches the pattern and is unique", (t) => {
  const errors = validateBackends([
    backend(""),
    backend("has space"),
    backend("a".repeat(65)),
    backend("twin"),
    backend("twin"),
  ])
  t.deepEqual(
    errors.map((e) => e.name),
    ["required", "invalid", "invalid", "duplicate", "duplicate"],
  )
})

test("endpoint is required", (t) => {
  t.deepEqual(validateBackends([backend("b1", "")]), [{ endpoint: "required" }])
})

test("capacity is an integer of at least 1, or absent", (t) => {
  const errors = validateBackends([
    backend("b1", "ws://a", { capacity: 1 }),
    backend("b2", "ws://a", { capacity: 0 }),
    backend("b3", "ws://a", { capacity: 1.5 }),
    backend("b4", "ws://a", { capacity: "abc" }),
    backend("b5", "ws://a", { capacity: null }),
  ])
  t.deepEqual(
    errors.map((e) => e.capacity),
    [undefined, "invalid", "invalid", "invalid", "invalid"],
  )
})

test("capacity text is parsed to an integer, empty removes it", (t) => {
  t.is(parseCapacity("12"), 12)
  t.is(parseCapacity(" 3 "), 3)
  t.is(parseCapacity(""), undefined)
  t.is(parseCapacity("1.5"), "1.5")
  t.is(parseCapacity("-2"), "-2")
})

test("hasBackendErrors ignores types without backends", (t) => {
  const backends = [backend("twin"), backend("twin")]
  t.true(hasBackendErrors({ type: "voxstral", backends }))
  t.false(hasBackendErrors({ type: "linto", backends }))
  t.false(hasBackendErrors({ type: "voxstral" }))
})

test("nextBackendName picks a free name", (t) => {
  t.is(nextBackendName([]), "backend-1")
  t.is(nextBackendName([backend("backend-2")]), "backend-3")
  t.is(nextBackendName([backend("x"), backend("backend-2")]), "backend-3")
})

test("withBackends always sends the list for types that accept it", (t) => {
  t.deepEqual(withBackends({ type: "voxstral" }).backends, [])
  const backends = [backend("b1")]
  t.is(withBackends({ type: "openai_streaming", backends }).backends, backends)
  t.false("backends" in withBackends({ type: "linto" }))
})
