import { sendRequest } from "../../tools/request/sendRequest"
import { API_ENDPOINTS } from "@/const/apiEndpoints.js"

// The SaaS plugin (linto-saas) is mounted at /cloud on studio-api, sibling to
// /api (so the Stripe webhook bypasses studio auth).
const CLOUD_API = `${API_ENDPOINTS.root}/cloud`

// GET /cloud/plans -> [{ planKey, displayName, description, pricing, entitlements }]
export async function apiGetPlans(notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/plans`,
    { method: "get" },
    {},
    notif,
  )
  return res?.data
}

// GET /cloud/packs -> [{ packKey, kind, displayName, minutes, amountCents, currency, plans }]
export async function apiGetPacks(notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/packs`,
    { method: "get" },
    {},
    notif,
  )
  return res?.data
}

// GET /cloud/usage/:orgId -> { planKey, mode, seats, capabilities, live }
export async function apiGetUsage(organizationId, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/usage/${organizationId}`,
    { method: "get" },
    {},
    notif,
  )

  // if (res?.data?.live) {
  //     res.data.live = {
  //       ...res.data.live,
  //       balance: 7,
  //       lowBalance: true,
  //       unmetered: false,
  //     }
  //   }
  return res?.data
}

// GET /cloud/usage/:orgId/members -> { planKey, seats, members: { userId: {cap:{used,events}} } }
export async function apiGetUsageByMember(organizationId, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/usage/${organizationId}/members`,
    { method: "get" },
    {},
    notif,
  )
  return res?.data
}

// GET /cloud/credits/:orgId -> { balance, expiresAt, lowBalance, lots }
export async function apiGetCredits(organizationId, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/credits/${organizationId}`,
    { method: "get" },
    {},
    notif,
  )
  return res?.data
}

// GET /cloud/subscriptions?organizationId=... -> [subscription] (org admin)
export async function apiGetSubscriptions(organizationId, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/subscriptions`,
    { method: "get" },
    { organizationId },
    notif,
  )
  return res?.data
}

// POST /cloud/subscriptions { organizationId | organizationName, planKey, seats?, interval?, returnUrl? }
// -> { url, sessionId, organizationId }: the Checkout page to redirect to, and the
// org the plan is bought for (created hidden with organizationName). On refusal,
// { errorCode } ("already_subscribed"…, null when the API gave none).
export async function apiCreateCheckout(payload, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/subscriptions`,
    { method: "post" },
    payload,
    notif,
  )
  if (res?.status === "success" && res.data?.url) return res.data
  return { errorCode: res?.error?.response?.data?.error ?? null }
}

// POST /cloud/credits/checkout { organizationId, packKey, returnUrl? }
// -> { url, sessionId }. One-time payment for a live pack; the caller redirects
// the browser to url and comes back with ?type=credits&status=success|cancel.
export async function apiCreateCreditsCheckout(
  organizationId,
  { packKey, returnUrl } = {},
  notif = null,
) {
  const res = await sendRequest(
    `${CLOUD_API}/credits/checkout`,
    { method: "post" },
    { organizationId, packKey, returnUrl },
    notif,
  )
  return res?.data
}

// POST /cloud/portal { organizationId, returnUrl?, flow? } -> { url, sessionId }
// Stripe Customer Portal (invoices, card, billing details, cancellation); the
// caller redirects to url. flow "payment_method_update" lands straight on the
// card update screen. 409 no_stripe_customer when the org never paid.
export async function apiCreatePortalSession(
  organizationId,
  { returnUrl, flow } = {},
  notif = null,
) {
  const res = await sendRequest(
    `${CLOUD_API}/portal`,
    { method: "post" },
    { organizationId, returnUrl, flow },
    notif,
  )
  return res?.data
}

// GET /cloud/billing?organizationId=... (org admin) -> { paymentMethod,
// upcomingInvoice, invoices }, read from Stripe. upcomingInvoice carries
// proration and tax: the only amount to show for the next charge. An org that
// never paid gets { paymentMethod: null, upcomingInvoice: null, invoices: [] }.
export async function apiGetBillingOverview(organizationId, notif = null) {
  const res = await sendRequest(
    `${CLOUD_API}/billing`,
    { method: "get" },
    { organizationId },
    notif,
  )
  return res?.data
}

// POST /cloud/subscriptions/change -> updated subscription. Plan, period or
// seats of a billed org, in place with proration; a free planKey cancels, at
// period end unless immediate.
export async function apiChangeSubscription(
  organizationId,
  { planKey, interval, seats, immediate } = {},
  notif = null,
) {
  const res = await sendRequest(
    `${CLOUD_API}/subscriptions/change`,
    { method: "post" },
    { organizationId, planKey, interval, seats, immediate },
    notif,
  )
  return res?.data
}

// --- Backoffice (platform sys-admin). sendRequest adds userScope=backoffice on
// /backoffice pages; elsewhere (the dev block) pass { backoffice: true }. ---

function adminUrl(path, backoffice) {
  return `${CLOUD_API}/admin${path}${backoffice ? "?userScope=backoffice" : ""}`
}

// GET /cloud/admin/orgs/:orgId -> { planKey, seats, mode, seatsMax, subscription, usage, lots }
export async function apiAdminGetOrgBilling(
  organizationId,
  { backoffice = false } = {},
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs/${organizationId}`, backoffice),
    { method: "get" },
    {},
    notif,
  )
  return res?.data
}

// GET /cloud/admin/orgs?enriched&limit&offset -> [subscription row], most
// recent first; enriched adds usage, the org summary (live, gauges, locked).
export async function apiAdminListOrgs(
  query = {},
  { backoffice = false } = {},
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs`, backoffice),
    { method: "get" },
    query,
    notif,
  )
  return res?.data
}

// GET /cloud/admin/ledger.csv?from&to&format -> CSV text, or { from, to, rows }
// with format=json
export async function apiAdminGetLedgerExport(
  query = {},
  { backoffice = false } = {},
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/ledger.csv`, backoffice),
    { method: "get" },
    query,
    notif,
  )
  return res?.data
}

// POST /cloud/admin/orgs/:orgId/lots/:lotId/refund -> { refunded, stripeRefundId, lotId }
// Refunds the pack at Stripe; the minutes come back through the webhook.
export async function apiAdminRefundLot(
  organizationId,
  lotId,
  { backoffice = false } = {},
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs/${organizationId}/lots/${lotId}/refund`, backoffice),
    { method: "post" },
    {},
    notif,
  )
  return res?.data
}

// POST /cloud/admin/orgs/:orgId/mode { mode: normal|comp|managed, seatsMax? } -> { subscription }
// seatsMax (managed only): the contract's seat cap, null lifts it.
export async function apiAdminSetOrgMode(
  organizationId,
  payload,
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs/${organizationId}/mode`),
    { method: "post" },
    payload,
    notif,
  )
  return res?.data
}

// POST /cloud/admin/orgs/:orgId/plan { planKey, seats?, until?, reason? }
// -> { updated, subscription } ; 409 { reason } when Stripe bills the org or
// its mode is not normal. A plan billed outside Stripe; free_payg takes any
// non-Stripe plan off (200 { reason: "already_free" } when there is none).
export async function apiAdminSetManualPlan(
  organizationId,
  payload,
  { backoffice = false } = {},
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs/${organizationId}/plan`, backoffice),
    { method: "post" },
    payload,
    notif,
  )
  // A refusal is an answer too: { updated: false, reason } comes back as is
  return res?.data ?? res?.error?.response?.data
}

// Runs the requests of an offer change in order (computeOrgOfferSteps) and
// stops at the first refusal -> { applied: true } or { applied: false, reason }.
// Taking a manual plan off an org without one answers "already_free": done.
export async function apiAdminApplyOrgOffer(organizationId, steps) {
  for (const { route, payload } of steps) {
    if (route === "mode") {
      const res = await apiAdminSetOrgMode(organizationId, payload)
      if (!res) return { applied: false, reason: "mode_refused" }
    } else {
      const res = await apiAdminSetManualPlan(organizationId, payload)
      if (!res?.updated && res?.reason !== "already_free")
        return { applied: false, reason: res?.reason || "unknown" }
    }
  }
  return { applied: true }
}

// POST /cloud/admin/orgs/:orgId/credits { minutes, reason } -> { granted, balance }
export async function apiAdminGrantCredits(
  organizationId,
  { minutes, reason },
  notif = null,
) {
  const res = await sendRequest(
    adminUrl(`/orgs/${organizationId}/credits`),
    { method: "post" },
    { minutes, reason },
    notif,
  )
  return res?.data
}
