import test from "ava"
import { computeOrgOfferSteps } from "../computeOrgOfferSteps.js"

const VALUES = {
  offer: "free",
  seats: "",
  until: "",
  seatsMax: "",
  reason: "",
}

test("a business quote on a free org is one manual plan", (t) => {
  t.deepEqual(
    computeOrgOfferSteps({
      fromOffer: "free",
      values: {
        ...VALUES,
        offer: "business_quote",
        seats: "5",
        until: "2030-01-31",
        reason: "devis 42",
      },
      hasStripeSubscription: false,
    }),
    [
      {
        route: "plan",
        payload: {
          planKey: "business",
          seats: 5,
          until: "2030-01-31T23:59:59.999Z",
          reason: "devis 42",
        },
      },
    ],
  )
})

test("a business quote leaves comp or managed first", (t) => {
  const steps = computeOrgOfferSteps({
    fromOffer: "comp",
    values: { ...VALUES, offer: "business_quote" },
    hasStripeSubscription: false,
  })
  t.deepEqual(
    steps.map((step) => step.route),
    ["mode", "plan"],
  )
  t.deepEqual(steps[0].payload, { mode: "normal" })
})

test("back to free takes the manual plan off, after leaving a server mode", (t) => {
  t.deepEqual(
    computeOrgOfferSteps({
      fromOffer: "managed",
      values: { ...VALUES, reason: " fin de contrat " },
      hasStripeSubscription: false,
    }),
    [
      { route: "mode", payload: { mode: "normal", reason: "fin de contrat" } },
      {
        route: "plan",
        payload: { planKey: "free_payg", reason: "fin de contrat" },
      },
    ],
  )
})

test("back to free leaves a Stripe subscription alone", (t) => {
  t.deepEqual(
    computeOrgOfferSteps({
      fromOffer: "comp",
      values: VALUES,
      hasStripeSubscription: true,
    }),
    [{ route: "mode", payload: { mode: "normal" } }],
  )
})

test("comp and managed are one mode change, the cap for managed only", (t) => {
  t.deepEqual(
    computeOrgOfferSteps({
      fromOffer: "business_quote",
      values: { ...VALUES, offer: "managed", seatsMax: "20" },
      hasStripeSubscription: false,
    }),
    [{ route: "mode", payload: { mode: "managed", seatsMax: 20 } }],
  )
  t.deepEqual(
    computeOrgOfferSteps({
      fromOffer: "free",
      values: { ...VALUES, offer: "comp", seatsMax: "20" },
      hasStripeSubscription: false,
    }),
    [{ route: "mode", payload: { mode: "comp" } }],
  )
})
