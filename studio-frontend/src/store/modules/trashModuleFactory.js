import createMediaModule from "@/store/modules/mediaModuleFactory"
import {
  apiRestoreConversations,
  apiDeleteTrashedConversations,
  apiEmptyTrash,
} from "@/api/studio-api/conversation"
import i18n from "@/i18n"
import { computeOrganizationStoreType } from "@/tools/store/computeOrganizationStoreType.js"

function notify(dispatch, type, message) {
  dispatch("system/addNotification", { type, message }, { root: true })
}

// The media module of the trash of an organization, with the two ways out of
// it: a media is restored, or deleted for good
export default function createTrashModule(organizationId) {
  // Every media of the trash, whatever its transcription state
  const mediaModule = createMediaModule({
    organizationId,
    apiScope: `organizations/${organizationId}/trash`,
    status: null,
  })

  return {
    ...mediaModule,
    actions: {
      ...mediaModule.actions,
      async restoreMedias({ commit, dispatch }, { ids }) {
        const res = await apiRestoreConversations(organizationId, ids)
        if (res?.status !== "success") {
          notify(
            dispatch,
            "error",
            i18n.t("media_explorer.trash.error_restoring"),
          )
          return
        }

        commit("deleteMedias", ids)
        commit("clearSelectedMedias")
        // The medias are back in the folders of the organization
        dispatch(
          computeOrganizationStoreType(organizationId, "folders/fetchFolders"),
          null,
          { root: true },
        ).catch((error) => console.error("Folders reload failed", error))
        notify(
          dispatch,
          "success",
          i18n.tc("media_explorer.trash.restored", ids.length),
        )
      },
      async deleteMediasPermanently({ commit, dispatch }, { ids }) {
        const res = await apiDeleteTrashedConversations(organizationId, ids)
        if (res?.status !== "success") {
          notify(dispatch, "error", i18n.t("media_explorer.error_deleting"))
          return
        }

        const deleted = res.data.deleted
        commit("deleteMedias", deleted)
        commit("clearSelectedMedias")
        notify(
          dispatch,
          "success",
          i18n.tc("media_explorer.trash.deleted", deleted.length),
        )
      },
      async emptyTrash({ dispatch }) {
        const res = await apiEmptyTrash(organizationId)
        // A media that could not be deleted is still listed
        await Promise.all([dispatch("load"), dispatch("loadStatusCount")])
        if (res?.status !== "success" || res.data.failed > 0) {
          notify(
            dispatch,
            "error",
            i18n.t("media_explorer.trash.error_emptying"),
          )
          return
        }

        notify(dispatch, "success", i18n.t("media_explorer.trash.emptied"))
      },
    },
  }
}
