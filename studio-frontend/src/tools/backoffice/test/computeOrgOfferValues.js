import test from "ava"
import { computeOrgOfferValues } from "../computeOrgOfferValues.js"

test("a business quote gives its seats and the day it ends", (t) => {
  t.deepEqual(
    computeOrgOfferValues({
      mode: "normal",
      seats: 5,
      seatsMax: null,
      subscription: {
        source: "manual",
        validUntil: "2030-01-31T23:59:59.999Z",
      },
    }),
    {
      offer: "business_quote",
      seats: "5",
      until: "2030-01-31",
      seatsMax: "",
      reason: "",
    },
  )
})

test("an open-ended business quote has no end date", (t) => {
  const values = computeOrgOfferValues({
    mode: "normal",
    seats: 2,
    subscription: { source: "manual", validUntil: null },
  })
  t.is(values.until, "")
})

test("outside a business quote, seats start at the floor and no end date", (t) => {
  t.deepEqual(
    computeOrgOfferValues({
      mode: "managed",
      seats: 12,
      seatsMax: 20,
      subscription: { source: "system", validUntil: null },
    }),
    { offer: "managed", seats: "2", until: "", seatsMax: "20", reason: "" },
  )
})
