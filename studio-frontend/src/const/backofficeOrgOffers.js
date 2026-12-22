// Offers the backoffice puts an organization on, in display order: the columns
// of the comparison table. Only comp and managed are server modes; free and
// business_quote are the normal mode, without or with a plan billed outside
// Stripe (a manual plan).
export const ORG_OFFERS = ["free", "business_quote", "comp", "managed"]

// Rows of the comparison table, in display order
export const ORG_OFFER_COMPARISON_ROWS = [
  "purpose",
  "setting",
  "plan",
  "team",
  "transcription",
  "ai",
  "api",
  "features",
  "live",
  "seats",
  "email",
  "end_date",
]

// Plan a business quote puts the organization on, and the one that takes it off
export const BUSINESS_QUOTE_PLAN_KEY = "business"
export const FREE_PLAN_KEY = "free_payg"

// Seat floor of the business plan, applied by the server too
export const BUSINESS_QUOTE_MIN_SEATS = 2
