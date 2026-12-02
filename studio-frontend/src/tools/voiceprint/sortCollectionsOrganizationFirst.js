import { COLLECTION_TYPE } from "./voiceprintConstants.js"

// The organization collection, that every organization has, comes before the
// collections made by hand, which keep their order.
export function sortCollectionsOrganizationFirst(collections) {
  return [...collections].sort(
    (a, b) => isOrganizationCollection(b) - isOrganizationCollection(a),
  )
}

function isOrganizationCollection(collection) {
  return Number(collection.type === COLLECTION_TYPE.ORGANIZATION)
}
