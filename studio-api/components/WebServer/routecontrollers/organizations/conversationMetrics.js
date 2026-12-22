const model = require(`${process.cwd()}/lib/mongodb/models`)

const { ConversationNotFound } = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)

const { collectMetrics, METRICS_PROJECTION } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/metrics`,
)

// A media of another organization answers as a missing one
async function getConversationMetrics(req, res, next) {
  try {
    const conversations = await model.conversations.getById(
      req.params.conversationId,
      [...METRICS_PROJECTION, "organization"],
    )
    const conversation = conversations[0]
    if (
      conversations.length !== 1 ||
      conversation.organization.organizationId !== req.params.organizationId
    ) {
      throw new ConversationNotFound()
    }

    res.status(200).send(await collectMetrics(conversation))
  } catch (err) {
    next(err)
  }
}

module.exports = {
  getConversationMetrics,
}
