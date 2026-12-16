const PUBLIC = "public"
// A quick meeting is "user", or "user-public" once shared by its owner
const USER = "user"
const USER_PUBLIC = "user-public"

function isPublicLink(visibility) {
  return visibility === PUBLIC || visibility === USER_PUBLIC
}

module.exports = { USER, USER_PUBLIC, isPublicLink }
