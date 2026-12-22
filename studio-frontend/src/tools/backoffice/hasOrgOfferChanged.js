import { parseSeatCount } from "../seats/parseSeatCount.js"

// Whether the offer form differs from the organization as loaded (both from
// computeOrgOfferValues), on what the chosen offer sends: the reason alone
// changes nothing.
export function hasOrgOfferChanged(saved, values) {
  switch (true) {
    case saved.offer !== values.offer:
      return true
    case values.offer === "business_quote":
      return (
        parseSeatCount(saved.seats) !== parseSeatCount(values.seats) ||
        saved.until.trim() !== values.until.trim()
      )
    case values.offer === "managed":
      return parseSeatCount(saved.seatsMax) !== parseSeatCount(values.seatsMax)
    default:
      return false
  }
}
