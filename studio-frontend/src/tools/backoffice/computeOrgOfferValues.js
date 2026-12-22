import { computeOrgOffer } from "./computeOrgOffer.js"
import { BUSINESS_QUOTE_MIN_SEATS } from "../../const/backofficeOrgOffers.js"

// Values of the offer form for an organization as loaded: strings, like the
// inputs hold them. Outside a business quote, its seats start at the floor,
// ready for one to be set. The end date is the day of validUntil (UTC), what the date
// input shows and buildManualPlanPayload turns back into the end of that day.
export function computeOrgOfferValues(billing) {
  const offer = computeOrgOffer(billing)
  const validUntil = billing.subscription?.validUntil
  return {
    offer,
    seats: String(
      offer === "business_quote" ? billing.seats : BUSINESS_QUOTE_MIN_SEATS,
    ),
    until:
      offer === "business_quote" && validUntil ? validUntil.slice(0, 10) : "",
    seatsMax: billing.seatsMax == null ? "" : String(billing.seatsMax),
    reason: "",
  }
}
