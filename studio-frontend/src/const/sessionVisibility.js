// Session visibilities. A quick session (microphone, visio) is "user", or
// "user-public" once its owner shares it: only the quick session routes of
// the API write them, so they tell a quick session apart from a Sessions-mode
// one. Keep in step with studio-api (lib/dao/session/visibilities.js).
export const SESSION_VISIBILITY = Object.freeze({
  PUBLIC: "public",
  ORGANIZATION: "organization",
  PRIVATE: "private",
  QUICK_PRIVATE: "user",
  QUICK_PUBLIC: "user-public",
})

export const QUICK_SESSION_VISIBILITIES = Object.freeze([
  SESSION_VISIBILITY.QUICK_PRIVATE,
  SESSION_VISIBILITY.QUICK_PUBLIC,
])
