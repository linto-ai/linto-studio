import test from "ava"
import { withExternalTranslator } from "../transcriberProfileExternalTranslator.js"

test("withExternalTranslator sends null when there is no pin", (t) => {
  t.is(withExternalTranslator({ type: "linto" }).externalTranslator, null)
  t.is(
    withExternalTranslator({ externalTranslator: null }).externalTranslator,
    null,
  )
  t.is(
    withExternalTranslator({ externalTranslator: "" }).externalTranslator,
    null,
  )
  t.is(
    withExternalTranslator({ externalTranslator: "  " }).externalTranslator,
    null,
  )
})

test("withExternalTranslator keeps the pin, trimmed", (t) => {
  t.is(
    withExternalTranslator({ externalTranslator: " gemma " })
      .externalTranslator,
    "gemma",
  )
})

test("withExternalTranslator leaves the rest of the config alone", (t) => {
  const config = { type: "voxstral", backends: [], externalTranslator: "gemma" }
  t.deepEqual(withExternalTranslator(config), config)
  t.not(withExternalTranslator(config), config)
})
