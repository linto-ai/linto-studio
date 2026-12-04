const debug = require("debug")(
  "linto:components:WebServer:routecontrollers:administration:conversations",
)

const model = require(`${process.cwd()}/lib/mongodb/models`)
const { throwIfError } = require(`${process.cwd()}/lib/utility/throwIfError`)
const { deleteFromTrashByBatch } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/trash`,
)

// The media whose days in the trash are over
async function listExpired(size) {
  return throwIfError(await model.conversations.listTrashExpired(size))
}

async function deleteExpiredConversations(req, res, next) {
  try {
    // One that fails is tried again at the next call
    const { deleted, failed } = await deleteFromTrashByBatch(req, listExpired)

    res.status(200).send({
      message: "Conversations over their time in the trash have been deleted",
      deleted,
      failed,
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { deleteExpiredConversations }
