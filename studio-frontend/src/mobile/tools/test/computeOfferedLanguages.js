import test from "ava"
import { computeOfferedLanguages } from "../computeOfferedLanguages.js"

test("computeOfferedLanguages() lists detection first, then each language once", (t) => {
  t.deepEqual(
    computeOfferedLanguages([
      { serviceName: "a", language: "fr-FR,en-US" },
      { serviceName: "b", language: "*" },
      { serviceName: "c", language: "fr-CA,de-DE" },
    ]),
    ["*", "fr", "en", "de"],
  )
})

test("computeOfferedLanguages() offers no detection when no service detects", (t) => {
  t.deepEqual(
    computeOfferedLanguages([{ serviceName: "a", language: "it-IT" }]),
    ["it"],
  )
})

test("computeOfferedLanguages() takes a service without languages as detecting", (t) => {
  t.deepEqual(computeOfferedLanguages([{ serviceName: "a" }]), ["*"])
})
