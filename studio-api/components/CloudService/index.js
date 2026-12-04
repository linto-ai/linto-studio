const Component = require(`../component.js`)

// The private SaaS plugin is not a declared dependency: it is installed into the
// image at deploy time. This module is only required when "CloudService" is in
// COMPONENTS, so a missing package is an operator error, reported as such.
let createPaymentProcessor
try {
  ;({ createPaymentProcessor } = require("linto-saas"))
} catch (err) {
  throw new Error(
    "CloudService is enabled but the private 'linto-saas' plugin is not installed. " +
      "Install it in studio-api (npm install <path-to-linto-saas>) or drop " +
      "CloudService from COMPONENTS to run the open-source build. " +
      `Original error: ${err.message}`,
  )
}

const auth_middlewares = require(
  `${process.cwd()}/components/WebServer/config/passport/middleware`,
)
const organization_access = require(
  `${process.cwd()}/components/WebServer/middlewares/access/organization`,
)
const platform_access = require(
  `${process.cwd()}/components/WebServer/middlewares/access/platform`,
)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const USER_TYPE = require(`${process.cwd()}/lib/dao/users/types`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const { adoptDefaultOrganization } = require(
  `${process.cwd()}/components/WebServer/controllers/user/defaultOrganization`,
)
const LogManager = require(`${process.cwd()}/lib/logger/manager`)
const logger = require(`${process.cwd()}/lib/logger/logger`)
const saas = require(`${process.cwd()}/lib/saas`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)
const { endSession } = require(
  `${process.cwd()}/components/WebServer/controllers/session/conversation.js`,
)
const orgaUtility = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)

const ROLE_MAP = {
  member: ROLES.MEMBER,
  uploader: ROLES.UPLOADER,
  maintainer: ROLES.MAINTAINER,
  admin: ROLES.ADMIN,
}

// Studio's identity model, injected into the plugin's /cloud router. The plugin
// sets req.saasOrgId per route; these decide.
function buildGuards() {
  return {
    authenticate: auth_middlewares.isAuthenticate,

    // Caller holds >= roleName in req.saasOrgId, or is a platform sys-admin.
    authorizeOrg: (roleName) => async (req, res, next) => {
      try {
        const right = ROLE_MAP[roleName]
        if (!right)
          throw new Error(
            `CloudService: unknown role "${roleName}" in authorizeOrg`,
          )
        if (await platform_access.isSystemAdministrator(req)) {
          req.userRole = ROLES.ADMIN
          return next()
        }
        await organization_access.access(
          req,
          next,
          req.saasOrgId,
          req.payload.data.userId,
          right,
        )
      } catch (err) {
        next(err)
      }
    },

    // Backoffice routes: platform sys-admin, which studio only grants with
    // ?userScope=backoffice (the front adds it on /backoffice pages).
    authorizePlatformAdmin: platform_access.isPlatformSystemAdministrator,

    // null on failure so the plugin falls back to the request instead of
    // mis-billing.
    resolveSeats: async (orgId) => {
      try {
        const orgs = await model.organizations.getById(orgId)
        if (!orgs || orgs.length !== 1) return null
        return saas.requiredSeats(orgs[0])
      } catch (e) {
        return null
      }
    },
  }
}

// Organization hooks of the plugin (SPEC-SAAS §3.2 pending org, §4.2 lock)
function buildOrganizationHooks() {
  return {
    // false = team org (bought with a plan or created under one): the plugin
    // locks it out while it has no team plan. null when the org is unknown.
    isPersonal: async (orgId) => {
      const rows = throwIfError(
        await model.organizations.getByIdFilter(orgId, { personal: 1 }),
      )
      if (rows.length !== 1) return null
      return rows[0].personal !== false
    },
    // A plan sold with its own organization (Business): the org exists, hidden,
    // before Checkout so Stripe metadata can carry its id; the webhook reveals it.
    createPending: async ({ ownerUserId, name }) => {
      if (!ownerUserId) {
        throw new Error("CloudService: createPending needs the caller userId")
      }
      return throwIfError(
        await model.organizations.createPending(ownerUserId, name),
      )
    },
    activate: async (orgId) => {
      const rows = throwIfError(await model.organizations.getById(orgId))
      if (rows.length !== 1) return false
      if (!throwIfError(await model.organizations.activatePending(orgId)))
        return false
      await adoptDefaultOrganization(rows[0].owner, rows[0])
      return true
    },
    // What Stripe prefills at Checkout: the buyer's e-mail (the owner's when
    // the buyer has none, an API account), and the org name as customer name
    billingContact: async ({ orgId, userId }) => {
      const [orgs, buyerEmail] = await Promise.all([
        model.organizations.getByIdFilter(orgId, { name: 1, owner: 1 }),
        emailOf(userId),
      ])
      const org = throwIfError(orgs)[0] || null
      const owner = org && org.owner !== userId ? org.owner : null
      const email = buyerEmail || (await emailOf(owner))
      return { email, name: org ? org.name : null }
    },
    // Anchor of a free org's monthly quotas (SPEC-SAAS §1.5): they reset on the
    // monthly anniversary of the org, as a paid org's do on its billing day.
    createdAt: async (orgId) => {
      const rows = throwIfError(
        await model.organizations.getByIdFilter(orgId, { created: 1 }),
      )
      return rows.length === 1 ? rows[0].created || null : null
    },
    // The plugin sweeps the never-paid organizations: those still hidden
    // since before a date, and the way to drop one.
    pendingBefore: async (before) => {
      const rows = throwIfError(
        await model.organizations.listPendingBefore(before),
      )
      return rows.map((org) => org._id.toString())
    },
    remove: (orgId) => orgaUtility.deleteOrganizationCascade(orgId),
  }
}

// Session hooks of the plugin: a session it cuts off ends as any other does,
// stored into a conversation then deleted
function buildSessionHooks() {
  return { end: endSession }
}

// E-mail of a user, null for no id, an unknown user or an account without one
async function emailOf(userId) {
  if (!userId) return null
  const rows = throwIfError(
    await model.users.getByIdFilter(userId, { email: 1 }),
  )
  return (rows[0] && rows[0].email) || null
}

// The plugin's view of a caller, read by the engine on gated requests and,
// cached, by the API-call meter. Null when the user does not exist.
async function resolveRequester(userId) {
  const rows = await model.users.getByIdFilter(userId, {
    type: 1,
    emailIsVerified: 1,
  })
  const user = Array.isArray(rows) ? rows[0] : null
  if (!user) return null
  return {
    type: user.type === USER_TYPE.M2M ? "machine" : "user",
    emailVerified: user.emailIsVerified === true,
  }
}

/**
 * Loads the private linto-saas plugin and mounts its routers. Enabled only when
 * "CloudService" is in COMPONENTS, so the open-source build never loads it.
 *
 * The plugin opens its own mongoose connection to studio's Mongo (same env)
 * and keeps its data in saas_* collections. /cloud runs behind studio's guards;
 * /cloud/webhook is raw-body, Stripe-signed, outside JWT auth.
 */
class CloudService extends Component {
  constructor(app) {
    super(app, "WebServer")

    this.id = this.constructor.name
    this.app = app

    // SAAS_DEFAULT_PLAN_KEY is the plan an org WITHOUT a subscription row falls
    // back to. Point it at a permissive plan on the first activation while the
    // existing orgs are classified, then set it back (SPEC-SAAS.md §6).
    this.paymentProcessor = createPaymentProcessor({
      seedOnStart: true,
      defaultPlanKey: process.env.SAAS_DEFAULT_PLAN_KEY || undefined,
      stripe: {},
      resolveRequester,
      organizations: buildOrganizationHooks(),
      sessions: buildSessionHooks(),
    })
    saas.register(this.paymentProcessor)

    // Init runs in the background. A failure leaves the plugin loaded and every
    // gate fail-closed (402/403 everywhere); make it impossible to miss.
    this.paymentProcessor.on("error", (err) => {
      logger.error(
        `[saas] plugin init failed, every SaaS gate now denies: ${err && err.message}`,
      )
    })

    // Billing events -> studio's activity log (backoffice "Facturation" tab).
    this.paymentProcessor.on("saas-event", (event) => {
      LogManager.logSaasEvent(event)
    })

    // Machine-token API calls are counted by the plugin; studio only offers the
    // slot after authentication (lib/saas.afterAuth).
    this.paymentProcessor.hostAfterAuth = this.paymentProcessor.apiCallMeter()

    // Webhook first: the /cloud router parses JSON, which would consume the
    // raw body Stripe signs.
    this.app.components.WebServer.express.use(
      "/cloud/webhook",
      this.paymentProcessor.webhookRouter(),
    )
    this.app.components.WebServer.express.use(
      "/cloud",
      this.paymentProcessor.apiRouter(buildGuards()),
    )

    return this
  }
}

module.exports = (app) => new CloudService(app)
