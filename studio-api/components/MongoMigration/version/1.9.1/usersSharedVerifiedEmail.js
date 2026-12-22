const debug = require("debug")(
  `linto:components:MongoMigration:version:1.9.1:usersSharedVerifiedEmail`,
)

const logger = require(`${process.cwd()}/lib/logger/logger`)

// Accounts created without SMTP also got the verified addresses of the
// previous ones: drop those that are the primary address of another account
module.exports = {
  async up(db) {
    const users = db.collection("users")
    const cursor = users.find(
      { "verifiedEmail.0": { $exists: true } },
      { projection: { email: 1, verifiedEmail: 1 } },
    )

    let cleaned = 0
    for await (const user of cursor) {
      const others = user.verifiedEmail.filter((email) => email !== user.email)
      if (others.length === 0) continue

      const owned = await users.distinct("email", {
        _id: { $ne: user._id },
        email: { $in: others },
      })
      if (owned.length === 0) continue

      await users.updateOne(
        { _id: user._id },
        { $pull: { verifiedEmail: { $in: owned } } },
      )
      cleaned++
    }
    logger.info(`Removed addresses of other users from ${cleaned} accounts`)
  },

  // The removed addresses never belonged to these accounts
  async down() {},
}
