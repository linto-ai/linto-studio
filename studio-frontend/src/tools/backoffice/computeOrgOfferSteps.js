import { buildOrgModePayload } from "./buildOrgModePayload.js"
import { buildManualPlanPayload } from "./buildManualPlanPayload.js"
import {
  BUSINESS_QUOTE_PLAN_KEY,
  FREE_PLAN_KEY,
} from "../../const/backofficeOrgOffers.js"

// Requests that move an organization from its offer to the chosen one, in
// order: { route: "mode" | "plan", payload }. The server sets a manual plan on
// a normal org only, so leaving comp or managed comes first. Back to free, the
// manual plan is taken off (a no-op on an org without one, and the one leaving
// comp may give back), except under a Stripe subscription, never touched here.
export function computeOrgOfferSteps({
  fromOffer,
  values,
  hasStripeSubscription,
}) {
  const reason = values.reason.trim()
  const reasonField = reason ? { reason } : {}
  const leaveServerMode = ["comp", "managed"].includes(fromOffer)
    ? [{ route: "mode", payload: { mode: "normal", ...reasonField } }]
    : []
  switch (values.offer) {
    case "comp":
    case "managed":
      return [
        {
          route: "mode",
          payload: {
            ...buildOrgModePayload({
              mode: values.offer,
              seatsMax: values.seatsMax,
            }),
            ...reasonField,
          },
        },
      ]
    case "business_quote":
      return [
        ...leaveServerMode,
        {
          route: "plan",
          payload: buildManualPlanPayload({
            planKey: BUSINESS_QUOTE_PLAN_KEY,
            seats: values.seats,
            until: values.until,
            reason,
          }),
        },
      ]
    default:
      if (hasStripeSubscription) return leaveServerMode
      return [
        ...leaveServerMode,
        {
          route: "plan",
          payload: buildManualPlanPayload({ planKey: FREE_PLAN_KEY, reason }),
        },
      ]
  }
}
