import test from "ava"
import { hasOrgOfferChanged } from "../hasOrgOfferChanged.js"

const SAVED_QUOTE = {
  offer: "business_quote",
  seats: "5",
  until: "2030-01-31",
  seatsMax: "",
  reason: "",
}

test("another offer is a change", (t) => {
  t.true(hasOrgOfferChanged(SAVED_QUOTE, { ...SAVED_QUOTE, offer: "comp" }))
})

test("a business quote changes with its seats or its end date", (t) => {
  t.true(hasOrgOfferChanged(SAVED_QUOTE, { ...SAVED_QUOTE, seats: "6" }))
  t.true(hasOrgOfferChanged(SAVED_QUOTE, { ...SAVED_QUOTE, until: "" }))
  t.false(hasOrgOfferChanged(SAVED_QUOTE, { ...SAVED_QUOTE, seats: "5.0" }))
})

test("a managed org changes with its seat cap", (t) => {
  const saved = { ...SAVED_QUOTE, offer: "managed", seatsMax: "" }
  t.true(hasOrgOfferChanged(saved, { ...saved, seatsMax: "10" }))
  t.false(hasOrgOfferChanged(saved, { ...saved, seatsMax: "0" }))
})

test("the reason alone, or a field the offer does not send, is no change", (t) => {
  t.false(hasOrgOfferChanged(SAVED_QUOTE, { ...SAVED_QUOTE, reason: "devis" }))
  const comp = { ...SAVED_QUOTE, offer: "comp" }
  t.false(hasOrgOfferChanged(comp, { ...comp, seats: "9", seatsMax: "3" }))
})
