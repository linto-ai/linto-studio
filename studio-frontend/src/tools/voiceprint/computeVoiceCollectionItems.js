import resolveDiarizationCollectionName from "./resolveDiarizationCollectionName.js"
import { sortCollectionsOrganizationFirst } from "./sortCollectionsOrganizationFirst.js"
import { COLLECTION_TYPE } from "./voiceprintConstants.js"

/**
 * The voice collections as the items of a selection list (PopoverList,
 * SelectField): the organization one first, under its fixed name and
 * description, the others as they were named.
 * @param {{ _id: string, type: string, name?: string, description?: string }[]} collections
 * @param {(key: string) => string} t - the i18n translate function
 * @returns {{ id: string, name: string, description?: string }[]}
 */
export function computeVoiceCollectionItems(collections, t) {
  return sortCollectionsOrganizationFirst(collections).map((collection) => ({
    id: collection._id,
    name: resolveDiarizationCollectionName(collection, t),
    description:
      collection.type === COLLECTION_TYPE.ORGANIZATION
        ? t("speaker_diarization.organization_collection_description")
        : collection.description,
  }))
}
