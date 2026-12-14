<template>
  <div class="folder-tree">
    <nav>
      <ul class="folder-tree__list">
        <FolderTreeNode
          v-for="folder in folderTree"
          :key="folder._id"
          :folder="folder"
          :selectedFolderId="selectedFolderId"
          :depth="0"
          :userRole="currentUserRole"
          :userId="currentUserId"
          @select="selectFolder"
          @rename="handleRename"
          @delete="handleDelete"
          @create-child="handleCreateChild"
          @manage-access="handleManageAccess"
          @drop-media="handleDropMedia" />
        <FolderTreeNode
          v-if="isAtLeastMaintainer && !showCreateInput"
          :folder="createFolderEntry"
          :virtual="true"
          icon="plus"
          @select="toggleCreate" />
      </ul>
    </nav>

    <div class="folder-tree__create" v-if="showCreateInput">
      <FormInput
        :field="createField"
        v-model="newFolderName"
        :focus="showCreateInput"
        inputFullWidth
        withConfirmation
        @on-confirm="handleCreate"
        @on-cancel="cancelCreate"
        @keyup.esc.native="cancelCreate"
        @keyup.enter.native="handleCreate" />
    </div>

    <FolderAccessModal
      v-if="accessFolder"
      :value="!!accessFolder"
      :folder="accessFolder"
      @input="accessFolder = null"
      @on-cancel="accessFolder = null" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"
import { getStoreModuleState } from "@/tools/store/getStoreModuleState.js"
import { computeMediaListStoreType } from "@/tools/store/computeMediaListStoreType.js"
import { NO_FOLDERS } from "@/const/folderStore.js"
import FolderTreeNode from "./FolderTreeNode.vue"
import FolderAccessModal from "./FolderAccessModal.vue"
import FormInput from "@/components/molecules/FormInput.vue"
// Button is registered globally by the atoms plugin (components/atoms/index.js).

export default {
  name: "FolderTree",
  mixins: [orgaRoleMixin, organizationStoreMixin],
  components: { FolderTreeNode, FolderAccessModal, FormInput },
  data() {
    return {
      showCreateInput: false,
      newFolderName: "",
      createField: {
        placeholder: this.$t("folders.create_placeholder"),
        error: null,
      },
      accessFolder: null,
    }
  },
  watch: {
    // On mount and on every organization change
    loadableOrganizationId: {
      immediate: true,
      handler(organizationId) {
        if (organizationId) this.loadFolders()
      },
    },
    showCreateInput(val) {
      if (!val) {
        this.createField.error = null
      }
    },
  },
  computed: {
    ...mapGetters("organizations", ["activeOrganizationId"]),
    // The menu also shows on routes without an organization: the active
    // one, the last the user worked in
    organizationId() {
      return this.activeOrganizationId
    },
    // Module of the media list shown, its search and tags filter the tree
    mediaListStoreType() {
      return computeMediaListStoreType(
        this.organizationId,
        this.$store.getters["organizations/getCurrentMediaList"],
      )
    },
    // Set once the organization's module is there to load into
    loadableOrganizationId() {
      return this.org.isRegistered() ? this.organizationId : null
    },
    ...mapOrgGetters({
      folderTree: { name: "folders/getFolderTree", fallback: NO_FOLDERS },
    }),
    // Fake folder for the trailing "+" row (rendered via FolderTreeNode,
    // virtual mode) — _id never matches a real selectedFolderId, so it's
    // never shown as active.
    createFolderEntry() {
      return { _id: "__create__", name: this.$t("folders.create") }
    },
    selectedFolderId() {
      const storeScope = this.mediaListStoreType
      const hasSearch = this.$store.getters[`${storeScope}/search`]
      const hasTags =
        (
          getStoreModuleState(this.$store.state, storeScope)?.selectedTagIds ??
          []
        ).length > 0
      if (hasSearch || hasTags) return "__search__"
      return this.$route.params.folderId
    },
    currentUserRole() {
      return (
        this.$store.getters["organizations/getRoleInOrganization"](
          this.organizationId,
        ) || 0
      )
    },
    currentUserId() {
      return this.$store.getters["user/getUserId"] || ""
    },
  },
  methods: {
    ...mapOrgActions({ fetchFolders: "folders/fetchFolders" }),
    async loadFolders() {
      try {
        await this.fetchFolders()
      } catch (error) {
        console.error("cannot load the folders", error)
      }
    },
    toggleCreate() {
      this.showCreateInput = !this.showCreateInput
    },
    clearSearch() {
      const storeScope = this.mediaListStoreType
      const hasSearch = !!this.$store.getters[`${storeScope}/search`]
      const hasTags =
        (
          getStoreModuleState(this.$store.state, storeScope)?.selectedTagIds ??
          []
        ).length > 0
      if (!hasSearch && !hasTags) return
      this.$store.dispatch(`${storeScope}/setSearchQuery`, "")
      this.$store.dispatch(`${storeScope}/clearSelectedTagIds`)
    },
    selectFolder(folderId) {
      this.clearSearch()
      if (
        this.$route.params.folderId === folderId &&
        this.$route.name === "explore"
      )
        return
      this.$router.push({
        name: "explore",
        params: {
          organizationId: this.organizationId,
          folderId,
        },
      })
    },
    async handleCreate() {
      if (!this.showCreateInput || this._creating) return
      const name = this.newFolderName.trim()
      if (!name) {
        this.createField.error = this.$t("folders.name_required")
        return
      }
      this._creating = true
      try {
        await this.org.dispatch("folders/createFolder", { name })
        this.newFolderName = ""
        this.createField.error = null
        this.showCreateInput = false
      } finally {
        this._creating = false
      }
    },
    cancelCreate() {
      this.newFolderName = ""
      this.createField.error = null
      this.showCreateInput = false
    },
    async handleRename({ folderId, name }) {
      await this.org.dispatch("folders/updateFolder", {
        folderId,
        payload: { name },
      })
    },
    async handleDelete(folderId) {
      await this.org.dispatch("folders/deleteFolder", folderId)
      if (this.$route.params.folderId === folderId) {
        this.$router.push({
          name: "explore",
          params: { organizationId: this.organizationId },
        })
      }
    },
    async handleCreateChild({ parentId, name }) {
      await this.org.dispatch("folders/createFolder", {
        name,
        parentId,
      })
    },
    handleManageAccess(folder) {
      this.accessFolder = folder
    },
    async refreshAfterDrop() {
      await this.fetchFolders()
    },
    async handleDropMedia({ folderId, conversationIds }) {
      try {
        await this.org.dispatch("folders/moveConversationsToFolder", {
          folderId,
          conversationIds,
        })
        await this.refreshAfterDrop()
        const storeScope = this.mediaListStoreType
        // Remove moved medias from current list instead of full reload
        const currentFolderId = this.$route.params.folderId
        if (folderId !== currentFolderId) {
          this.$store.commit(`${storeScope}/deleteMedias`, conversationIds)
        }
        this.$store.commit(`${storeScope}/clearSelectedMedias`)
      } catch (error) {
        console.error("Error moving conversations to folder:", error)
      }
    },
  },
}
</script>

<style lang="scss">
.folder-tree {
  display: flex;
  flex-direction: column;
  overflow-x: hidden;

  &__create {
    padding: 0.25rem 1rem;

    :deep(.form-field) {
      gap: 0;
    }
    :deep(.form-field__input) {
      padding: 0.3em 0.5em;
      font-size: 0.85em;
    }
    :deep(.form-field__error) {
      font-size: 0.7em;
    }
  }

  &__list {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.35em 0.5em;
    cursor: pointer;
    font-size: 0.85em;
    color: var(--text-primary);
    border-left: 2px solid transparent;

    &:hover {
      background-color: var(--primary-soft);
    }

    &--active {
      background-color: var(--primary-soft);
      border-left-color: var(--primary-color);
      font-weight: 600;
    }
  }
}
</style>
