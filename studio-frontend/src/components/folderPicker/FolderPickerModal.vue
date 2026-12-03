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
import { mapGetters, mapState } from "vuex"
import BareModal from "@/components/molecules/BareModal.vue"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import RIGHTS from "@/const/userRights"
import FolderPicker from "./FolderPicker.vue"

// The folder picker in a dialog, fed by the folders store. Mount it with
// v-if when it opens: each opening reloads the folders and starts afresh.
export default {
  name: "FolderPickerModal",
  components: { BareModal, FolderPicker },
  props: {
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
    ...mapState("folders", ["folders"]),
    ...mapGetters("folders", { recentFolderIds: "getRecentFolderIds" }),
    ...mapGetters("organizations", { userRole: "getUserRoleInOrganization" }),
    ...mapGetters("user", { userId: "getUserId" }),
  },
  mounted() {
    this.loadFolders()
  },
  methods: {
    async loadFolders() {
      this.$store.dispatch("folders/fetchRecentFolders")
      try {
        await this.$store.dispatch("folders/fetchFolders")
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
      const isLoading = (state, getters) => getters["folders/getLoading"]
      if (!isLoading(this.$store.state, this.$store.getters)) return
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
        return await this.$store.dispatch("folders/createFolder", {
          name,
          parentId,
        })
      } catch {
        return null
      }
    },
    select(folderId) {
      this.$store.dispatch("folders/rememberRecentFolder", folderId)
      this.$emit("select", folderId)
      this.$emit("close")
    },
  },
}
</script>
