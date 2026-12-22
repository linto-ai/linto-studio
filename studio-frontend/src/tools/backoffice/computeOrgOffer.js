// Offer of an organization (see ORG_OFFERS) from its backoffice billing:
// GET /cloud/admin/orgs/:id. An org paying through Stripe is on "free": its
// subscription is shown apart, under the offer selector.
export function computeOrgOffer({ mode, subscription }) {
  switch (true) {
    case mode === "comp":
      return "comp"
    case mode === "managed":
      return "managed"
    case subscription?.source === "manual":
      return "business_quote"
    default:
      return "free"
  }
}
