// Session visibilities. A quick meeting (microphone, visio) is "user", or
// "user-public" once its owner shares it. Only the quickMeeting routes write
// these two: they are what tells a quick meeting apart from a Sessions-mode
// session (billing, rights, listings). Keep in step with the cloud service
// (src/live/sessionKind.js) and the front (const/sessionVisibility.js).
const visibilities = Object.freeze({
  PUBLIC: "public",
  ORGANIZATION: "organization",
  PRIVATE: "private",
  USER: "user",
  USER_PUBLIC: "user-public",
  QUICK_MEETING: Object.freeze(["user", "user-public"]),
  // Readable by anyone through the public link
  PUBLIC_LINK: Object.freeze(["public", "user-public"]),
  isQuickMeeting: (visibility) =>
    visibilities.QUICK_MEETING.includes(visibility),
  isPublicLink: (visibility) => visibilities.PUBLIC_LINK.includes(visibility),
})

module.exports = visibilities
