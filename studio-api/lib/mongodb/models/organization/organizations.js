const debug = require("debug")("linto:lib:mongodb:models:organizations")
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const SECURITY_LEVELS = require(
  `${process.cwd()}/lib/dao/conversation/securityLevels`,
)
const TYPE = require(`${process.cwd()}/lib/dao/organization/categoryType`)
const COLOR = require(`${process.cwd()}/lib/dao/organization/color`)
const { regexContains, escapeRegex } = require(
  `${process.cwd()}/lib/utility/escapeRegex`,
)

const DEFAULT_PERMISSION = require(
  `${process.cwd()}/lib/dao/organization/permissions`,
).getDefaultPermissions()
const MongoModel = require(`../../model`)

const categoriesModel = require(`../taxonomy/categories`)
const tagsModel = require(`../taxonomy/tags`)

const moment = require("moment")

// sso holds the client secret: only the dedicated admin route exposes it.
// sessionNotice is served by its own sub-resource and on the session answers.
const public_projection = { token: 0, sso: 0, sessionNotice: 0 }

// Orgs bought with a plan stay hidden until paid (see createPending)
const VISIBLE = { pendingCheckout: { $exists: false } }

const memberOf = (userId) => ({
  ...VISIBLE,
  users: { $elemMatch: { userId: userId.toString() } },
})

const SORTABLE_COMPUTED_FIELDS = {
  userNumber: { $size: { $ifNull: ["$users", []] } },
}

class OrganizationModel extends MongoModel {
  constructor() {
    super("organizations")
  }

  async create(payload) {
    try {
      payload.permissions = DEFAULT_PERMISSION // We don't allow user to set permissions orga permissions
      const dateTime = moment().format()
      payload.created = dateTime
      payload.last_update = dateTime
      payload.personal = false
      payload.securityLevel = SECURITY_LEVELS.getValueOrDefault(
        payload.securityLevel,
      )

      const result = await this.mongoInsert(payload)

      const { systemCategory, labelsCategory, tagsCategory } =
        await this.createOrganizationSystemCategories(
          result.insertedId.toString(),
        )

      result.categories = [systemCategory, labelsCategory, tagsCategory]

      return result
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async createOrganizationSystemCategories(organizationId) {
    try {
      const labelsCategory = await categoriesModel.create({
        color: COLOR.getRandomColor(),
        name: "labels",
        scopeId: organizationId,
        type: TYPE.SYSTEM,
      })
      const tagsCategory = await categoriesModel.create({
        color: COLOR.getRandomColor(),
        name: "tags",
        scopeId: organizationId,
        type: TYPE.SYSTEM,
      })
      await tagsModel.createDefaultTags(organizationId, tagsCategory.insertedId)

      return { labelsCategory, tagsCategory }
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async createDefault(userId, organizationName, oPayload) {
    try {
      let payload = {
        owner: userId,
        name: organizationName,
        users: [{ userId: userId, role: ROLES.ADMIN }],
        personal: true,
        ...oPayload,
      }
      const dateTime = moment().format()
      payload.created = dateTime
      payload.last_update = dateTime

      payload.permissions = DEFAULT_PERMISSION // We don't allow user to set permissions orga permissions
      payload.securityLevel = SECURITY_LEVELS.getValueOrDefault(
        payload.securityLevel,
      )

      const result = await this.mongoInsert(payload)

      // When a new organization is created, we create the main category "system"
      const { labelsCategory, tagsCategory } =
        await this.createOrganizationSystemCategories(
          result.insertedId.toString(),
        )

      // We add the default categories to the organization
      result.categories = [labelsCategory, tagsCategory]

      return result
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Hidden until the SaaS plugin activates it (SPEC-SAAS §3.2); holds only its
  // buyer, members are invited once it is paid. A retry for the same owner and
  // name reuses the row.
  async createPending(userId, name) {
    try {
      const pendingCheckout = { since: new Date() }
      const existing = await this.mongoRequest(
        {
          owner: userId.toString(),
          name,
          pendingCheckout: { $exists: true },
        },
        { projection: { _id: 1 } },
      )
      if (existing.length > 0) {
        await this.mongoUpdateOne({ _id: existing[0]._id }, "$set", {
          pendingCheckout,
        })
        return existing[0]._id.toString()
      }
      const result = await this.createDefault(userId.toString(), name, {
        personal: false,
        pendingCheckout,
      })
      if (result instanceof Error) return result
      return result.insertedId.toString()
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // true when the org was pending and is now visible
  async activatePending(id) {
    try {
      const result = await this.mongoUpdateOne(
        { _id: this.getObjectId(id), pendingCheckout: { $exists: true } },
        "$unset",
        { pendingCheckout: "" },
      )
      if (result.modifiedCount !== 1) return false
      await this.mongoUpdateOne({ _id: this.getObjectId(id) }, "$set", {
        last_update: moment().format(),
      })
      return true
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async listPendingBefore(date) {
    try {
      return await this.mongoRequest(
        { "pendingCheckout.since": { $lt: date } },
        { projection: { _id: 1 } },
      )
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async createOrgaByAdmin(payload) {
    try {
      const dateTime = moment().format()
      payload.created = dateTime
      payload.last_update = dateTime
      payload.securityLevel = SECURITY_LEVELS.getValueOrDefault(
        payload.securityLevel,
      )
      const result = await this.mongoInsert(payload)
      return result
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // update an organization
  async updateOrgaByAdmin(payload) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(payload._id),
      }
      if (payload.organizationId) delete payload.organizationId
      delete payload._id
      payload.last_update = moment().format()

      let mutableElements = payload
      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // get all organizations. scope.ids / scope.excludeIds restrict the set.
  async getAll(filter, scope = {}) {
    try {
      let query = {}
      if (filter.name) {
        query.name = regexContains(filter.name)
      }
      if (filter.matchingMail) {
        query.matchingMail = regexContains(filter.matchingMail)
      }

      if (filter.hidePersonal === "true") {
        query.personal = false
      }

      if (scope.ids) {
        query._id = { $in: scope.ids.map((id) => this.getObjectId(id)) }
      } else if (scope.excludeIds) {
        query._id = { $nin: scope.excludeIds.map((id) => this.getObjectId(id)) }
      }

      if (!filter) return await this.mongoRequest(query)
      else
        return await this.mongoAggregatePaginate(
          query,
          public_projection,
          filter,
          SORTABLE_COMPUTED_FIELDS,
        )
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getById(id) {
    try {
      const query = {
        _id: this.getObjectId(id),
      }
      return await this.mongoRequest(query)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByIdFilter(id, filter = undefined) {
    try {
      const query = {
        _id: this.getObjectId(id),
      }
      return await this.mongoRequest(query, { ...filter })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByIds(ids, projection = undefined) {
    try {
      const query = {
        _id: { $in: this.getObjectIds(ids) },
      }
      return await this.mongoRequest(query, projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByIdAndUser(orgaId, userId, options = {}) {
    try {
      const { bypass = false } = options
      if (bypass) {
        return await this.mongoRequest(
          { _id: this.getObjectId(orgaId) },
          public_projection,
        )
      }
      const query = {
        _id: this.getObjectId(orgaId),
        ...VISIBLE,
        users: {
          $elemMatch: {
            userId: userId.toString(),
          },
        },
      }
      return await this.mongoRequest(query, public_projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByName(name) {
    try {
      const query = { name }
      return await this.mongoRequest(query, public_projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Resolve a user's personal/master organization (the billing subject used to
  // gate paid actions such as creating extra organizations). createDefault sets
  // {owner, personal:true} at signup; child orgs created via POST /organizations
  // are personal:false so they never match. Oldest wins for determinism.
  // Re-throws on DB error so callers can fail CLOSED (a billing gate must never
  // fail open).
  async getPersonalByOwner(userId) {
    const rows = await this.mongoRequest(
      { owner: userId.toString(), personal: true },
      public_projection,
    )
    if (!Array.isArray(rows) || rows.length === 0) return null
    rows.sort((a, b) => new Date(a.created) - new Date(b.created))
    return rows[0]
  }

  // Member ids only, for the user search gate
  async listByMember(userId) {
    try {
      return await this.mongoRequest(memberOf(userId), { "users.userId": 1 })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async listSelf(userId) {
    try {
      const organizations = await this.mongoRequest(
        memberOf(userId),
        public_projection,
      )

      if (organizations.length === 0) return organizations

      const orgIds = organizations.map((o) => o._id.toString())
      const allCategories =
        await categoriesModel.getSystemCategoriesByOrgIds(orgIds)

      const categoriesByOrg = new Map()
      for (const cat of allCategories) {
        const key = cat.scopeId
        if (!categoriesByOrg.has(key)) categoriesByOrg.set(key, [])
        categoriesByOrg.get(key).push(cat)
      }

      for (const organization of organizations) {
        organization.categories =
          categoriesByOrg.get(organization._id.toString()) || []
      }

      return organizations
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // update an organization
  async update(payload) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(payload._id),
      }
      if (payload.organizationId) delete payload.organizationId
      delete payload.permissions
      delete payload.securityLevel // security level is backoffice-only
      delete payload._id
      payload.last_update = moment().format()

      let mutableElements = payload
      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Login routing: the organization whose enabled SSO claims the email domain.
  // Oldest wins when several do. Re-throws on DB error (an auth gate must not
  // fail open).
  async getBySsoEmailDomain(domain) {
    const rows = await this.mongoRequest(
      { "sso.enabled": true, "sso.emailDomains": domain },
      { projection: { name: 1, sso: 1 }, sort: { created: 1 }, limit: 1 },
    )
    return rows[0] ?? null
  }

  // Domain rule: matchingMail is "@domain" or an address at that domain,
  // compared case-insensitively. Ids only, not paginated.
  async getByMatchingMailDomain(domain) {
    try {
      const query = {
        matchingMail: {
          $regex: `^[^@]*@${escapeRegex(domain)}$`,
          $options: "i",
        },
      }
      return await this.mongoRequest(query, { projection: { _id: 1 } })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Idempotent: matchedCount 0 when the user is already a member (or the
  // organization does not exist).
  async addMember(id, userId, role) {
    try {
      const query = {
        _id: this.getObjectId(id),
        "users.userId": { $ne: userId.toString() },
      }
      return await this.mongoUpdateOne(query, "$addToSet", {
        users: { userId: userId.toString(), role },
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // matchedCount 0 when the organization has no sso to remove
  async deleteSso(id) {
    try {
      const query = { _id: this.getObjectId(id), sso: { $exists: true } }
      return await this.mongoUpdateOne(query, "$unset", { sso: "" })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // The session notice (Markdown) alone: it reaches every viewer of a session,
  // public ones included, so no other organization field may come along.
  // Empty string when the organization has none, null when it does not exist.
  // Re-throws on DB error.
  async getSessionNotice(id) {
    const rows = await this.mongoRequest(
      { _id: this.getObjectId(id) },
      { projection: { _id: 0, sessionNotice: 1 } },
    )
    if (rows.length === 0) return null
    return rows[0].sessionNotice ?? ""
  }

  // null when the organization keeps its media, or does not exist.
  // Re-throws on DB error.
  async getMediaRetention(id) {
    const rows = await this.mongoRequest(
      { _id: this.getObjectId(id) },
      { projection: { _id: 0, mediaRetention: 1 } },
    )
    return rows[0]?.mediaRetention ?? null
  }

  // matchedCount 0 when the organization does not exist. Re-throws on DB error.
  async updateSessionNotice(id, sessionNotice) {
    return await this.mongoUpdateOne({ _id: this.getObjectId(id) }, "$set", {
      sessionNotice,
      last_update: moment().format(),
    })
  }

  // matchedCount 0 when the organization does not exist. Re-throws on DB error.
  async deleteSessionNotice(id) {
    return await this.mongoUpdateOne({ _id: this.getObjectId(id) }, "$unset", {
      sessionNotice: "",
    })
  }

  async delete(id) {
    try {
      const query = {
        _id: this.getObjectId(id),
      }
      return await this.mongoDelete(query)
    } catch (error) {
      console.error(error)
      return error
    }
  }
}

module.exports = new OrganizationModel()
