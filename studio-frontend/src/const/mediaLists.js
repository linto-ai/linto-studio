// Media lists of the explorer. Those of an organization live in its store
// module, at `org/<organizationId>/media/<list>`; those of the user in
// `<list>/conversations`.
export const ORGANIZATION_MEDIA_LISTS = Object.freeze([
  "done",
  "processing",
  "error",
  "trash",
])

export const USER_MEDIA_LISTS = Object.freeze(["favorites", "shared"])
