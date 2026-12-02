import { COLLECTION_TYPE } from "./voiceprintConstants.js"

// The collections identification starts on, before the user chooses: the
// organization collection, that every organization has. It is checked even
// with no voice enrolled yet.
export function computeDefaultCollectionIds(collections) {
  return collections
    .filter((collection) => collection.type === COLLECTION_TYPE.ORGANIZATION)
    .map((collection) => collection._id)
}
