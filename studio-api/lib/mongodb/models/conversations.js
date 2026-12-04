const MongoModel = require(`../model`)
const MongoDriver = require(`../driver`)
const debug = require("debug")("linto:lib:mongodb:models:conversations")
const { calculateObjectSize } = require("bson")

const moment = require("moment")
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const RIGHTS = require(`${process.cwd()}/lib/dao/conversation/rights`)
const TYPE = require(`${process.cwd()}/lib/dao/conversation/types`)
const PART_STATES = require(`${process.cwd()}/lib/dao/conversation/partStates`)
const MEDIA_RETENTION = require(
  `${process.cwd()}/lib/dao/organization/mediaRetention`,
)
const organizationsModel = require(`./organizations`)
const LISTED = require(`${process.cwd()}/lib/dao/conversation/listed`)
const TRASH = require(`${process.cwd()}/lib/dao/conversation/trash`)
const { regexContains } = require(`${process.cwd()}/lib/utility/escapeRegex`)

const BSON_MAX_SIZE = 16 * 1024 * 1024
class ConvoModel extends MongoModel {
  constructor() {
    super("conversations")
  }

  // Set once from the retention of the organization: changing the setting
  // later leaves it as is. A child is deleted with its parent.
  async stampExpiration(conversation) {
    delete conversation.expiresAt

    const organizationId = conversation.organization?.organizationId
    if (!organizationId || TYPE.isChild(conversation.type?.mode)) return

    const retention = await organizationsModel.getMediaRetention(organizationId)
    if (retention) {
      conversation.expiresAt = MEDIA_RETENTION.expirationDate(retention)
    }
  }

  // Media whose days in the trash are over, the oldest first
  async listTrashExpired(limit) {
    try {
      const query = { expiresAt: { $lte: TRASH.purgeDate() } }
      return await this.mongoRequest(query, {
        projection: { text: 0 },
        sort: { expiresAt: 1 },
        limit,
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async create(conversation) {
    try {
      const dateTime = moment().format()
      conversation.created = dateTime
      conversation.last_update = dateTime
      await this.stampExpiration(conversation)

      if (conversation.text?.length > 0) {
        let docSize = calculateObjectSize(conversation)
        if (docSize > BSON_MAX_SIZE) {
          const originalCount = conversation.text.length
          while (docSize > BSON_MAX_SIZE && conversation.text.length > 0) {
            conversation.text = conversation.text.slice(
              0,
              Math.floor(conversation.text.length * 0.8),
            )
            docSize = calculateObjectSize(conversation)
          }
          debug(
            `Conversation document exceeded BSON 16MB limit (${originalCount} turns), truncated to ${conversation.text.length} turns`,
          )
        }
      }

      return await this.mongoInsert(conversation)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async update(payload) {
    try {
      const operator = "$set"
      const conversationId = payload._id
      const query = {
        _id: this.getObjectId(conversationId),
      }

      if (payload.organizationId) delete payload.organizationId
      // Written by updateExpiration only: a document read earlier and written
      // back must not bring an old date back
      delete payload.expiresAt

      const dateTime = moment().format()
      payload.last_update = dateTime

      delete payload._id
      let mutableElements = payload

      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // null removes the date: the media is never deleted
  async updateExpiration(conversationId, expiresAt) {
    try {
      const query = { _id: this.getObjectId(conversationId) }
      return await this.mongoUpdateOne(query, "$set", {
        expiresAt,
        last_update: moment().format(),
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // last_update is kept: a restored media comes back where it was
  async moveToTrash(conversationId) {
    try {
      const query = {
        _id: this.getObjectId(conversationId),
        ...TRASH.kept(),
      }
      return await this.mongoUpdateOne(query, "$set", {
        expiresAt: moment().format(),
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // A restored media has no date anymore: it is kept until one is set again
  async restoreFromTrash(conversationIds) {
    try {
      const query = {
        _id: { $in: conversationIds.map((id) => this.getObjectId(id)) },
        ...TRASH.trashed(),
      }
      return await this.mongoUpdateMany(query, "$set", { expiresAt: null })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async updateRights(
    conversationId,
    organizationId,
    membersRight,
    customRights,
  ) {
    try {
      const query = {
        _id: this.getObjectId(conversationId),
        "organization.organizationId": organizationId,
      }
      return await this.mongoUpdateOne(query, "$set", {
        "organization.membersRight": membersRight,
        "organization.customRights": customRights,
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getConvos() {
    try {
      const query = {}
      const projection = {
        text: 0,
        speakers: 0,
        keywords: 0,
        highlights: 0,
      }

      return await this.mongoRequest(query, projection)
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async getConversationFromParent(id, projectionArray) {
    try {
      let query = {
        "type.from_parent_id": id,
      }

      let projection = {}
      if (projectionArray) {
        projectionArray.map((element) => {
          projection[element] = 1
        })
      }

      return await this.mongoRequest(query, projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByIdWithFilter(convId, projection) {
    try {
      const query = {
        _id: this.getObjectId(convId),
      }

      return await this.mongoRequest(query, projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getById(convoId, projectionArray) {
    try {
      const query = {
        _id: this.getObjectId(convoId),
      }
      let projection = {}
      if (projectionArray) {
        projectionArray.map((element) => {
          projection[element] = 1
        })
      }
      return await this.mongoRequest(query, projection)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getConvsListByIds(convIds, filter) {
    try {
      const query = {
        _id: {
          $in: this.getObjectIds(convIds),
        },
      }
      return await this.mongoRequest(query, filter)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // list conversation shared to the user
  async getByShare(idUser, filter = undefined) {
    try {
      let projection = {
        text: 0,
        speakers: 0,
        keywords: 0,
        highlights: 0,
        "jobs.transcription.job_logs": 0,
      }

      const query = {
        "type.mode": TYPE.CANONICAL,
        ...LISTED,
        ...TRASH.kept(),
        sharedWithUsers: {
          $elemMatch: {
            userId: idUser.toString(),
            right: { $bitsAnySet: RIGHTS.READ }, // Only get conversation where user has read access
          },
        },
      }

      if (filter?.name) {
        query.name = regexContains(filter.name)
      }

      if (filter?.description) {
        query.description = regexContains(filter.description)
      }
      if (filter?.tags) {
        filter.tags = filter.tags.split(",")
        query.tags = {
          $all: filter.tags,
        }
      }

      if (filter?.text) {
        query["text.raw_segment"] = regexContains(filter.text)
      }

      if (!filter) return await this.mongoRequest(query, projection)
      else return await this.mongoAggregatePaginate(query, projection, filter)
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async getTagByOrga(idOrga, tags) {
    const query = {
      "organization.organizationId": idOrga.toString(),
    }
    if (tags) {
      tags = tags.split(",")
      query.tags = {
        $all: tags,
      }
    }

    const projection = {
      tags: 1,
    }

    return await this.mongoRequest(query, projection)
  }

  async getTagByShare(idUser, filter = undefined) {
    const query = {
      sharedWithUsers: {
        $elemMatch: {
          userId: idUser.toString(),
        },
      },
    }
    if (filter.tags) {
      filter.tags = filter.tags.split(",")
      query.tags = {
        $elemMatch: {
          $in: filter.tags,
        },
      }
    }

    const projection = {
      tags: 1,
      name: 1,
    }

    return await this.mongoRequest(query, projection)
  }

  // list conversation from an organization id
  async getByOrga(idOrga, projection) {
    try {
      const query = {
        "organization.organizationId": idOrga.toString(),
        "type.mode": TYPE.CANONICAL,
      }
      if (!projection) {
        projection = {
          text: 0,
          speakers: 0,
          keywords: 0,
          highlights: 0,
        }
      }
      return await this.mongoRequest(query, projection)
    } catch (err) {
      console.error(err)
      return err
    }
  }

  // Shares received by a user (same rule as getByShare), for the search gate
  async listSharedWithUser(idUser) {
    try {
      const query = {
        "type.mode": TYPE.CANONICAL,
        ...LISTED,
        ...TRASH.kept(),
        sharedWithUsers: {
          $elemMatch: {
            userId: idUser.toString(),
            right: { $bitsAnySet: RIGHTS.READ },
          },
        },
      }
      return await this.mongoRequest(query, {
        owner: 1,
        "sharedWithUsers.$": 1,
      })
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async getSharedConvFromOrga(idOrga, idUser) {
    try {
      const query = {
        "organization.organizationId": idOrga.toString(),
        "type.mode": TYPE.CANONICAL,
        sharedWithUsers: {
          $elemMatch: {
            userId: idUser.toString(),
          },
        },
      }
      return await this.mongoRequest(query, {
        _id: 1,
        sharedWithUsers: 1,
        organization: 1,
      })
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async listConversationByOrgaRole(
    idOrga,
    role,
    projection,
    filter = undefined,
  ) {
    try {
      const query = {
        "organization.organizationId": idOrga.toString(),
      }
      if (!projection) {
        projection = {
          text: 0,
          speakers: 0,
          keywords: 0,
          highlights: 0,
        }
      }
      return await this.mongoRequest(query, projection)
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async updateConvOnTranscriptionResult(_id, conversation) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(_id),
      }

      let mutableElements = {
        speakers: conversation.speakers,
        text: conversation.text,
        metadata: conversation.metadata,
        jobs: conversation.jobs,
      }

      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async updateJob(_id, jobPayload) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(_id),
      }
      let mutableElements = {
        jobs: { ...jobPayload },
      }
      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // The position in parts is the arrival order of the appends
  async addPart(_id, organizationId, part) {
    try {
      const query = {
        _id: this.getObjectId(_id),
        "organization.organizationId": organizationId,
        "jobs.transcription.partial": true,
      }
      return await this.mongoUpdateOne(query, "$push", {
        "jobs.transcription.parts": part,
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // A part leaves a state once, whoever handles it: nothing matches afterwards
  async updatePart(_id, partId, state, values, content = {}) {
    try {
      const query = {
        _id: this.getObjectId(_id),
        "jobs.transcription.parts": { $elemMatch: { id: partId, state } },
      }
      const update = { $set: {} }
      for (const [key, value] of Object.entries(values)) {
        update.$set[`jobs.transcription.parts.$.${key}`] = value
      }
      if (content.text) {
        update.$push = {
          speakers: { $each: content.speakers },
          text: { $each: content.text },
        }
      }

      return await MongoDriver.constructor.db
        .collection(this.collection)
        .updateOne(query, update)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Only a part whose job is not dispatched yet can leave the queue
  async removePart(_id, partId) {
    try {
      const query = {
        _id: this.getObjectId(_id),
      }
      return await this.mongoUpdateOne(query, "$pull", {
        "jobs.transcription.parts": {
          id: partId,
          state: PART_STATES.UPLOADING,
        },
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // The audio only moves on from the file it was built on: a concurrent join
  // of the same part matches nothing
  async joinPart(_id, partId, previousFilepath, metadata) {
    try {
      const query = {
        _id: this.getObjectId(_id),
        "metadata.audio.filepath": previousFilepath,
        "jobs.transcription.parts": {
          $elemMatch: { id: partId, filepath: { $exists: true } },
        },
      }
      return await MongoDriver.constructor.db
        .collection(this.collection)
        .updateOne(query, {
          $set: {
            "metadata.audio": metadata.audio,
            "metadata.file": metadata.file,
            last_update: moment().format(),
          },
          $unset: { "jobs.transcription.parts.$.filepath": "" },
        })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async updateTurn(_id, text) {
    try {
      const query = {
        _id: this.getObjectId(_id),
      }
      const dateTime = moment().format()

      return await MongoDriver.constructor.db
        .collection(this.collection)
        .updateOne(query, {
          $set: { text: [...text], last_update: dateTime },
        })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async updateCategory(_id, category) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(_id),
      }
      let mutableElements = {
        category: [...category],
      }

      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async updateTag(_id, tags) {
    try {
      const operator = "$set"
      const query = {
        _id: this.getObjectId(_id),
      }
      let mutableElements = {
        tags: [...tags],
      }

      return await this.mongoUpdateOne(query, operator, mutableElements)
    } catch (error) {
      console.error(error)
      return error
    }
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

  async deleteTag(orgaId, tags) {
    try {
      const query = {
        "organization.organizationId": orgaId.toString(),
      }
      const operator = "$pull"

      let tagIds = tags
      if (typeof tags === "string") tagIds = tags.split(",")

      const values = {
        tags: {
          $in: tagIds,
        },
      }
      return await this.mongoUpdateMany(query, operator, values)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async addSharedUser(id, shared) {
    try {
      const query = {
        _id: this.getObjectId(id),
      }
      const operator = "$addToSet"
      const values = {
        sharedWithUsers: shared,
      }
      return await this.mongoUpdateOne(query, operator, values)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async listProcessingConversations(organizationId) {
    try {
      const query = {
        "organization.organizationId": organizationId.toString(),
        "jobs.transcription.state": {
          $nin: ["error", "done"],
        },
        "type.mode": TYPE.CANONICAL,
        ...LISTED,
        ...TRASH.kept(),
      }

      // The text of a conversation open to append grows while it is processing
      return await this.mongoRequest(query, { text: 0 })
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // Default right is 1 (read). trashed lists the trash instead of the media
  async listConvFromOrga(
    organizationId,
    userId,
    userRole,
    desiredAccess = 1,
    filter,
    trashed = false,
  ) {
    try {
      let projection = {
        page: 0,
        text: 0,
        "jobs.transcription.job_logs": 0,
      }

      let query = {
        "organization.organizationId": organizationId.toString(),
        "type.mode": TYPE.CANONICAL,
        ...LISTED,
        ...TRASH.filter(trashed),
        $or: [
          {
            "organization.customRights": {
              $elemMatch: {
                userId: userId,
                right: { $bitsAnySet: desiredAccess },
              },
            },
          },
          {
            "organization.customRights": {
              $not: {
                $elemMatch: {
                  userId: userId,
                },
              },
            },
          },
          { owner: userId },
        ],
      }

      if (filter.folderId !== undefined) {
        if (filter.folderId === null || filter.folderId === "null") {
          query.$and = query.$and || []
          query.$and.push({
            $or: [{ folderId: null }, { folderId: { $exists: false } }],
          })
        } else {
          query.folderId = filter.folderId
        }
      }

      if (filter.excludeFolderIds && filter.excludeFolderIds.length > 0) {
        query.$and = query.$and || []
        query.$and.push({
          $or: [
            { folderId: { $nin: filter.excludeFolderIds } },
            { folderId: null },
            { folderId: { $exists: false } },
          ],
        })
      }

      if (filter.tags && filter.filter === "notags") {
        // notags rules don't apply for highlighs category
        query.tags = {
          $nin: filter.tags,
        }
      } else if (filter.tags) {
        query.tags = {
          $all: filter.tags.split(","),
        }
      }
      if (filter.tags && filter.filter !== "notags") {
        query.tags = {
          $all: filter.tags.split(","),
        }
      }

      const searchConditions = []

      if (filter?.name) {
        searchConditions.push({
          name: regexContains(filter.name),
        })
      }

      if (filter?.text) {
        searchConditions.push({
          "text.raw_segment": regexContains(filter.text),
        })
      }

      if (["pending", "processing", "queued"].includes(filter?.processing)) {
        query["jobs.transcription.state"] = {
          $nin: ["error", "done"],
        }
        projection.skipProjection = true
      } else if (filter?.processing === "done") {
        query["jobs.transcription.state"] = "done"
      } else if (filter?.processing === "error") {
        query["jobs.transcription.state"] = "error"
      }

      if (searchConditions.length > 0) {
        // Ensure conversations match at least one of the search terms
        query.$and = [{ $or: searchConditions }]
      }

      if (userRole < ROLES.MAINTAINER) {
        // Below maintainer, only conversations where the user has access
        query["$or"][1]["organization.membersRight"] = {
          $bitsAnySet: desiredAccess,
        }
      }
      if (userRole >= ROLES.MAINTAINER) {
        // A maintainer can see all conversations in the organization
        delete query["$or"]
      }

      return await this.mongoAggregatePaginate(query, projection, filter)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async listConvFromConvIds(
    convIds,
    organizationId,
    userId,
    userRole,
    desiredAccess = 1,
    filter = {},
    trashed = false,
  ) {
    try {
      convIds = convIds.map((id) => {
        if (typeof id === "string") return this.getObjectId(id)
        else return id
      })

      let query = {
        _id: {
          $in: convIds,
        },
        "organization.organizationId": organizationId,
        "type.mode": TYPE.CANONICAL,
        ...TRASH.filter(trashed),
        $or: [
          {
            "organization.customRights": {
              $elemMatch: {
                userId: userId,
                right: { $bitsAnySet: desiredAccess },
              },
            },
          },
          {
            "organization.customRights": {
              $not: {
                $elemMatch: {
                  userId: userId,
                },
              },
            },
          },
          {
            sharedWithUsers: {
              $elemMatch: {
                userId: userId,
                right: { $bitsAnySet: desiredAccess },
              },
            },
          },
          { owner: userId },
        ],
      }

      if (userRole < ROLES.MAINTAINER) {
        // Below maintainer, only conversations where the user has access
        query["$or"][1]["organization.membersRight"] = {
          $bitsAnySet: desiredAccess,
        }
      }

      if (filter.tags) {
        query.tags = {
          $all: filter.tags.split(","),
        }
      }

      const searchConditions = []
      if (filter?.name) {
        searchConditions.push({
          name: regexContains(filter.name),
        })
      }
      if (filter?.text) {
        searchConditions.push({
          "text.raw_segment": regexContains(filter.text),
        })
      }
      if (searchConditions.length > 0) {
        query.$and = [{ $or: searchConditions }]
      }

      const projection = {
        page: 0,
        text: 0,
        "jobs.transcription.job_logs": 0,
      }

      return await this.mongoAggregatePaginate(query, projection, filter)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async listConvFromFavorite(convIds, filter) {
    try {
      let projection = {
        page: 0,
        text: 0,
        "jobs.transcription.job_logs": 0,
      }

      convIds = convIds.map((id) => {
        if (typeof id === "string") return this.getObjectId(id)
        else return id
      })

      let query = {
        _id: {
          $in: convIds,
        },
        "type.mode": TYPE.CANONICAL,
        ...LISTED,
        ...TRASH.kept(),
      }

      /* ----------------------- SEARCH name OR text ----------------------------- */
      const favSearch = []
      if (filter?.text) {
        favSearch.push({
          "text.raw_segment": regexContains(filter.text),
        })
      }
      if (filter?.name) {
        favSearch.push({
          name: regexContains(filter.name),
        })
      }
      if (favSearch.length > 0) {
        query.$and = [{ $or: favSearch }]
      }

      return await this.mongoAggregatePaginate(query, projection, filter)
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async listConvFromAccess(
    convIds,
    userId,
    orgaId,
    userRole,
    desiredAccess = 1,
    filter = {},
  ) {
    try {
      convIds = convIds.map((id) => {
        if (typeof id === "string") return this.getObjectId(id)
        else return id
      })

      let query = {
        _id: {
          $in: convIds,
        },
        "type.mode": TYPE.CANONICAL,
        $or: [
          {
            sharedWithUsers: {
              $elemMatch: {
                userId: userId,
                right: { $bitsAnySet: desiredAccess },
              },
            },
          },
        ],
      }

      if (userRole && userRole > ROLES.UNDEFINED) {
        query["$or"].push({
          "organization.organizationId": orgaId,
          "organization.customRights": {
            $elemMatch: {
              userId: userId,
              right: { $bitsAnySet: desiredAccess },
            },
          },
        })
        query["$or"].push({
          "organization.organizationId": orgaId,
          "organization.customRights": {
            $not: {
              $elemMatch: {
                userId: userId,
              },
            },
          },
        })

        if (userRole < ROLES.MAINTAINER)
          // Below maintainer, only conversations where the user has access
          query["$or"][2]["organization.membersRight"] = {
            $bitsAnySet: desiredAccess,
          }

        query["$or"].push({
          "organization.organizationId": orgaId,
          owner: userId,
        })
      }

      /* ------------------------ TAG & SEARCH filters --------------------------- */
      if (filter.tags) {
        query.tags = { $all: filter.tags.split(",") }
      }

      const accSearch = []
      if (filter?.name)
        accSearch.push({
          name: regexContains(filter.name),
        })
      if (filter?.text)
        accSearch.push({
          "text.raw_segment": regexContains(filter.text),
        })
      if (accSearch.length > 0) query.$and = [{ $or: accSearch }]

      const projectionAcc = {
        page: 0,
        text: 0,
        "jobs.transcription.job_logs": 0,
      }

      return await this.mongoRequest(query, projectionAcc)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getByFolderIds(folderIds, organizationId) {
    try {
      const query = {
        folderId: { $in: folderIds },
        "organization.organizationId": organizationId,
      }
      return await this.mongoRequest(query, {
        owner: 1,
        "organization.customRights": 1,
        "organization.membersRight": 1,
        "organization.organizationId": 1,
      })
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async updateFolderBatch(conversationIds, folderId, organizationId) {
    try {
      const objectIds = conversationIds.map((id) =>
        typeof id === "string" ? this.getObjectId(id) : id,
      )
      const query = {
        _id: { $in: objectIds },
        "organization.organizationId": organizationId,
      }
      return await this.mongoUpdateMany(query, "$set", {
        folderId: folderId,
      })
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async unsetFolderReferences(folderId, newFolderId, organizationId) {
    try {
      const query = {
        folderId: folderId,
        "organization.organizationId": organizationId,
      }
      return await this.mongoUpdateMany(query, "$set", {
        folderId: newFolderId,
      })
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async updateRightsBatchByFolderId(
    folderId,
    organizationId,
    membersRight,
    customRights,
  ) {
    try {
      const query = {
        folderId: folderId,
        "organization.organizationId": organizationId,
      }
      return await this.mongoUpdateMany(query, "$set", {
        "organization.membersRight": membersRight,
        "organization.customRights": customRights,
      })
    } catch (error) {
      console.error(error)
      throw error
    }
  }

  async countByAudioFilepath(filepath) {
    try {
      const query = { "metadata.audio.filepath": filepath }
      const result = await this.mongoRequest(query, { _id: 1 })
      return result.length
    } catch (error) {
      console.error(error)
      return 0
    }
  }

  async countMediaFromOrga(orgaIds) {
    try {
      return await this.mongoAggregate([
        {
          $match: {
            "organization.organizationId": { $in: orgaIds },
          },
        },
        {
          $group: {
            _id: "$organization.organizationId",
            total: { $sum: 1 },
          },
        },
      ])
    } catch (error) {
      console.error(error)
      return error
    }
  }
}

module.exports = new ConvoModel()
