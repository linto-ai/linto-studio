import createMediaModule from "@/store/modules/mediaModuleFactory"
import createTrashModule from "@/store/modules/trashModuleFactory"

// Media lists of one organization, at org/<organizationId>/media/<list>
// (the lists of ORGANIZATION_MEDIA_LISTS).
export function createMediaListsModule(organizationId) {
  const apiScope = `organizations/${organizationId}/conversations`
  return {
    namespaced: true,
    state: () => ({}),
    modules: {
      done: createMediaModule({ organizationId, apiScope, status: "done" }),
      processing: createMediaModule({
        organizationId,
        apiScope,
        status: "processing",
      }),
      error: createMediaModule({ organizationId, apiScope, status: "error" }),
      trash: createTrashModule(organizationId),
    },
  }
}
