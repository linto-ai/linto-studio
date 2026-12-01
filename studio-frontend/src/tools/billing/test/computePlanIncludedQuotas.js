import test from "ava"
import { computePlanIncludedQuotas } from "../computePlanIncludedQuotas.js"

const RESET_AT = "2026-12-20T00:00:00Z"

function balance(key, sources) {
  return { key, sources }
}

function planSource(total, resetAt = RESET_AT) {
  return { type: "plan", remaining: total, total, resetAt }
}

test("reads the minutes and credits the plan grants", (t) => {
  const balances = [
    balance("transcription", [
      planSource(120),
      { type: "packs", remaining: 300, total: 300 },
    ]),
    balance("live", [{ type: "packs", remaining: 60, total: 60 }]),
    balance("ai", [planSource(20)]),
  ]
  t.deepEqual(computePlanIncludedQuotas(balances), {
    minutes: 120,
    credits: 20,
    resetAt: RESET_AT,
  })
})

test("gives the total, not what is left of it", (t) => {
  const balances = [
    balance("transcription", [{ ...planSource(120), remaining: 15 }]),
    balance("ai", [{ ...planSource(20), remaining: 0 }]),
  ]
  t.is(computePlanIncludedQuotas(balances).minutes, 120)
  t.is(computePlanIncludedQuotas(balances).credits, 20)
})

test("is null when the plan grants no transcription", (t) => {
  const balances = [
    balance("transcription", []),
    balance("ai", [planSource(20)]),
  ]
  t.is(computePlanIncludedQuotas(balances), null)
})

test("is null when the plan grants no AI credits", (t) => {
  const balances = [balance("transcription", [planSource(120)])]
  t.is(computePlanIncludedQuotas(balances), null)
})

test("is null without balances", (t) => {
  t.is(computePlanIncludedQuotas(null), null)
})

test("takes the AI reset date when transcription has none", (t) => {
  const balances = [
    balance("transcription", [planSource(120, null)]),
    balance("ai", [planSource(20)]),
  ]
  t.is(computePlanIncludedQuotas(balances).resetAt, RESET_AT)
})
