<template>
  <BareModal
    :value="true"
    :aria-label="title"
    size="lg"
    cancel-on-escape
    @input="$emit('close')">
    <template #content>
      <FolderPicker
        :folders="folders"
        :folder-id="folderId"
        :loading="isLoadingFolders"
        :title="title"
        :confirm-label="confirmLabel"
        :recent-folder-ids="recentFolderIds"
        :can-create-folder-in="canCreateFolderIn"
        :create-folder="createFolder"
        @select="select"
        @cancel="$emit('close')" />
    </template>
  </BareModal>
</template>

<script>
import { mapGetters } from "vuex"
import BareModal from "@/components/molecules/BareModal.vue"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { NO_FOLDERS } from "@/const/folderStore.js"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"
import RIGHTS from "@/const/userRights"
import FolderPicker from "./FolderPicker.vue"

// The folder picker in a dialog, fed by the folders store of the given
// organization (the items' one, given by the parent: a media may belong to
// another organization than the page). Mount it with v-if when it opens:
// each opening reloads the folders and starts afresh.
export default {
  name: "FolderPickerModal",
  components: { BareModal, FolderPicker },
  props: {
    organizationId: { type: String, required: true },
    // Where browsing starts, usually the item's folder (null = root)
    folderId: { type: String, default: null },
    title: { type: String, required: true },
    // (folderName) => label of the confirm button
    confirmLabel: { type: Function, required: true },
  },
  data() {
    return {
      isLoadingFolders: true,
    }
  },
  computed: {
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    ...mapOrgGetters({
      folders: { name: "folders/getFolders", fallback: NO_FOLDERS },
      recentFolderIds: {
        name: "folders/getRecentFolderIds",
        fallback: NO_FOLDERS,
      },
    }),
    userRole() {
      return this.$store.getters["organizations/getRoleInOrganization"](
        this.organizationId,
      )
    },
    ...mapGetters("user", { userId: "getUserId" }),
  },
  mounted() {
    this.loadFolders()
  },
  methods: {
    ...mapOrgActions({
      fetchFolders: "folders/fetchFolders",
      fetchRecentFolders: "folders/fetchRecentFolders",
      rememberRecentFolder: "folders/rememberRecentFolder",
    }),
    async loadFolders() {
      try {
        await Promise.all([this.fetchRecentFolders(), this.fetchFolders()])
        await this.waitForFoldersFetch()
      } catch (error) {
        console.error("cannot load the folders of the picker", error)
        this.$store.dispatch("system/addNotification", {
          message: this.$t("folders.picker.load_error"),
          type: "error",
        })
      }
      this.isLoadingFolders = false
    },
    // fetchFolders returns at once when a fetch is already running (it only
    // queues a refresh): wait until the store is done loading.
    waitForFoldersFetch() {
      const org = this.org
      function isLoading() {
        return org.get("folders/getLoading", false)
      }
      if (!isLoading()) return
      return new Promise((resolve) => {
        const stopWatching = this.$store.watch(isLoading, (loading) => {
          if (loading) return
          stopWatching()
          resolve()
        })
      })
    },
    // Same rule as the server: maintainers create anywhere, others only in
    // a folder where they have the share right, never at the root.
    canCreateFolderIn(folder) {
      if (this.userRole >= ORGANIZATION_ROLES.MAINTAINER) return true
      return (folder?.members ?? []).some(
        (member) =>
          member.userId === this.userId &&
          RIGHTS.hasRightAccess(member.right, RIGHTS.SHARE),
      )
    },
    // The store notifies success and failure.
    async createFolder({ name, parentId }) {
      try {
        return await this.org.dispatch("folders/createFolder", {
          name,
          parentId,
        })
      } catch {
        return null
      }
    },
    select(folderId) {
      this.rememberRecentFolder(folderId).catch((error) =>
        console.error("cannot remember the folder", error),
      )
      this.$emit("select", folderId)
      this.$emit("close")
    },
  },
}
</script>
