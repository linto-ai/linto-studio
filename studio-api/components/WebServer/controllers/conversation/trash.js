const logger = require(`${process.cwd()}/lib/logger/logger`)
const LogManager = require(`${process.cwd()}/lib/logger/manager`)
const { deleteConversationCascade } = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)

const BATCH_SIZE = 100

// Deletes for good media of the trash and returns the ids of those deleted,
// each written to the activity log. One that fails stays in the trash
async function deleteFromTrash(req, conversations) {
  const deleted = []
  for (const conversation of conversations) {
    try {
      await deleteConversationCascade(conversation)
      deleted.push(conversation._id.toString())
      LogManager.logRetentionEvent(req, conversation)
    } catch (err) {
      logger.error(
        `Media ${conversation._id} not deleted from the trash: ${err.message}`,
      )
    }
  }
  return deleted
}

// Deletes for good, batch after batch, the media that listBatch(size) gives
async function deleteFromTrashByBatch(req, listBatch) {
  let deleted = 0
  let failed = 0
  let deletedIds
  // A full batch entirely deleted means that more may be waiting
  do {
    const conversations = await listBatch(BATCH_SIZE)
    deletedIds = await deleteFromTrash(req, conversations)
    deleted += deletedIds.length
    failed += conversations.length - deletedIds.length
  } while (deletedIds.length === BATCH_SIZE)

  return { deleted, failed }
}

module.exports = { deleteFromTrash, deleteFromTrashByBatch }
