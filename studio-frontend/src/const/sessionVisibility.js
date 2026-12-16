// A quick session (microphone, visio) is "user", or "user-public" once shared.
// Keep in step with studio-api (lib/dao/session/visibilities.js).
export const SESSION_VISIBILITY = Object.freeze({
  QUICK_PRIVATE: "user",
  QUICK_PUBLIC: "user-public",
})

export const QUICK_SESSION_VISIBILITIES = Object.freeze([
  SESSION_VISIBILITY.QUICK_PRIVATE,
  SESSION_VISIBILITY.QUICK_PUBLIC,
])
