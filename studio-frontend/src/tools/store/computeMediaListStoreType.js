import { ORGANIZATION_MEDIA_LISTS } from "../../const/mediaLists.js"
import { computeOrganizationStoreType } from "./computeOrganizationStoreType.js"

// Namespace of a media list's store module: under its organization's module
// for an organization list, a module spanning organizations for the user's
// lists (favorites, shared).
export function computeMediaListStoreType(organizationId, mediaList) {
  return ORGANIZATION_MEDIA_LISTS.includes(mediaList)
    ? computeOrganizationStoreType(organizationId, `media/${mediaList}`)
    : `${mediaList}/conversations`
}
