import test from "ava"
import { computeOrgOffer } from "../computeOrgOffer.js"

test("comp and managed come from the server mode", (t) => {
  t.is(computeOrgOffer({ mode: "comp", subscription: null }), "comp")
  t.is(
    computeOrgOffer({ mode: "managed", subscription: { source: "manual" } }),
    "managed",
  )
})

test("a manual plan on a normal org is a business quote", (t) => {
  t.is(
    computeOrgOffer({ mode: "normal", subscription: { source: "manual" } }),
    "business_quote",
  )
})

test("a normal org without a manual plan is free, Stripe or not", (t) => {
  t.is(computeOrgOffer({ mode: "normal", subscription: null }), "free")
  t.is(
    computeOrgOffer({
      mode: "normal",
      subscription: { source: "stripe", stripeSubscriptionId: "sub_1" },
    }),
    "free",
  )
})
