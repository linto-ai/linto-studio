const MongoModel = require(`../../model`)
const ROLES = require(`${process.cwd()}/lib/dao/organization/roles`)
const LISTED = require(`${process.cwd()}/lib/dao/conversation/listed`)
const TRASH = require(`${process.cwd()}/lib/dao/conversation/trash`)
class ConversationsSearchModel extends MongoModel {
  constructor() {
    super("conversations")
  }

  async getByTagAndOrga(idOrga, tagList) {
    try {
      const query = {
        "organization.organizationId": idOrga,
        tags: {
          $all: tagList,
        },
      }
      return await this.mongoRequest(query)
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async getByIdsAndTag(idList, tagList) {
    try {
      idList = idList.map((id) => {
        if (typeof id === "string") return this.getObjectId(id)
        else return id
      })

      let query = {
        _id: { $in: idList },
      }

      if (tagList) query.tags = { $all: tagList.split(",") }

      return await this.mongoRequest(query)
    } catch (err) {
      console.error(err)
      return err
    }
  }

  async countByFolderIds(folderIds, organizationId, userId, userRole) {
    const matchStage = {
      folderId: { $in: folderIds },
      "organization.organizationId": organizationId,
      ...LISTED,
      ...TRASH.kept(),
    }

    if (userRole < ROLES.MAINTAINER) {
      matchStage.$or = [
        {
          "organization.customRights": {
            $elemMatch: {
              userId: userId,
              right: { $bitsAnySet: 1 },
            },
          },
        },
        {
          "organization.customRights": {
            $not: { $elemMatch: { userId: userId } },
          },
          "organization.membersRight": { $bitsAnySet: 1 },
        },
        { owner: userId },
      ]
    }

    return await this.mongoAggregate([
      { $match: matchStage },
      { $group: { _id: "$folderId", count: { $sum: 1 } } },
    ])
  }

  async countByTagIds(tagIds, organizationId, folderId = undefined) {
    const matchQuery = {
      "organization.organizationId": organizationId.toString(),
      tags: { $in: tagIds },
      ...LISTED,
      ...TRASH.kept(),
    }
    if (folderId === "null" || folderId === null) {
      matchQuery.folderId = null
    } else if (folderId) {
      matchQuery.folderId = folderId
    }

    return await this.mongoAggregate([
      { $match: matchQuery },
      { $unwind: "$tags" },
      { $match: { tags: { $in: tagIds } } },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
    ])
  }
}

module.exports = new ConversationsSearchModel()
