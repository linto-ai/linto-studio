const MongoModel = require(`../../model`)

/**
 * ChatMessage Model
 *
 * Schema:
 * {
 *   _id: ObjectId,
 *   sessionId: string,
 *   role: string ("user" | "assistant"),
 *   content: string,
 *   tokenCount: number (optional, for assistant messages),
 *   created_at: Date,
 * }
 */
class ChatMessageModel extends MongoModel {
  constructor() {
    super("chatMessages")
  }

  async create(message) {
    try {
      message.created_at = new Date()
      return await this.mongoInsert(message)
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async getBySession(sessionId) {
    try {
      return await this.mongoRequest(
        { sessionId: sessionId.toString() },
        { sort: { created_at: 1 } },
      )
    } catch (error) {
      console.error(error)
      return error
    }
  }

  // One row at most: messages and tokens counted over the sessions
  async countUsageBySessions(sessionIds) {
    try {
      return await this.mongoAggregate([
        { $match: { sessionId: { $in: sessionIds } } },
        {
          $group: {
            _id: null,
            messages: { $sum: 1 },
            tokens: { $sum: "$tokenCount" },
          },
        },
      ])
    } catch (error) {
      console.error(error)
      return error
    }
  }

  async deleteBySession(sessionId) {
    try {
      return await this.mongoDeleteMany({
        sessionId: sessionId.toString(),
      })
    } catch (error) {
      console.error(error)
      return error
    }
  }
}

module.exports = new ChatMessageModel()
