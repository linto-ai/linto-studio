import { describeFolderPosition } from "@/tools/folders/describeFolderPosition.js"
import { buildFolderPath } from "@/tools/folders/buildFolderPath.js"
import { NO_FOLDERS } from "@/const/folderStore.js"
import { workspaceOrganizationMixin } from "@/mobile/mixins/workspaceOrganization.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"

// Where the media list stands in the folder tree: the current folder comes
// from the route, its sub-folders and ancestors from the folders store of
// the active workspace (loaded here).
export const folderNavigationMixin = {
  mixins: [workspaceOrganizationMixin],
  computed: {
    // Set once the organization's module is there to load into
    loadableOrganizationId() {
      return this.org.isRegistered() ? this.organizationId : null
    },
    folderId() {
      return this.$route.params.folderId ?? null
    },
    ...mapOrgGetters({
      folders: { name: "folders/getFolders", fallback: NO_FOLDERS },
    }),
    position() {
      return describeFolderPosition(this.folders, this.folderId)
    },
    currentFolder() {
      return this.position.current
    },
    subfolders() {
      return this.position.subfolders
    },
    // undefined at the top level (no "up" row), null when the parent is the
    // top level, the parent folder otherwise.
    parentFolder() {
      return this.position.parent
    },
    folderPath() {
      return buildFolderPath(this.folders, this.folderId)
    },
    parentRoute() {
      const parentId = this.currentFolder?.parentId
      if (!this.folderId) return { name: "home" }
      return parentId
        ? { name: "media", params: { folderId: parentId } }
        : { name: "media" }
    },
  },
  watch: {
    // On creation and on every organization change
    loadableOrganizationId: {
      immediate: true,
      handler(organizationId) {
        if (!organizationId) return
        this.org
          .dispatch("folders/fetchFolders")
          .catch((error) => console.error("cannot load the folders", error))
      },
    },
  },
}
