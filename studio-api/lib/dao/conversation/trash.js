const moment = require("moment")

const DEFAULT_RETENTION_DAYS = 7

// The trash is read from expiresAt: a media is in it once that date is over
const TRASH = Object.freeze({
  // Days in the trash before the media is deleted for good
  retentionDays: () => {
    const days = parseInt(process.env.MEDIA_TRASH_RETENTION_DAYS, 10)
    if (Number.isInteger(days) && days >= 0) return days
    return DEFAULT_RETENTION_DAYS
  },

  // expiresAt is over
  isTrashed: (conversation) =>
    Boolean(conversation.expiresAt) &&
    !moment(conversation.expiresAt).isAfter(moment()),

  // Filter: expiresAt is over
  trashed: () => ({ expiresAt: { $lte: moment().format() } }),

  // Filter: expiresAt is to come, or not set
  kept: () => ({ expiresAt: { $not: { $lte: moment().format() } } }),

  filter: (trashed) => {
    if (trashed) return TRASH.trashed()
    return TRASH.kept()
  },

  // expiresAt before this date: deleted for good
  purgeDate: () => moment().subtract(TRASH.retentionDays(), "day").format(),

  // expiresAt plus the days in the trash
  expirationDate: (conversation) =>
    moment(conversation.expiresAt).add(TRASH.retentionDays(), "day").format(),
})

module.exports = TRASH
