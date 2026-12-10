<template>
  <Modal
    :value="true"
    :title="title"
    size="md"
    :textActionApply="$t('share_menu.transfer.move_action')"
    iconActionApply="buildings"
    :disabledActionApply="!canMove"
    :loading="saving"
    :closeOnApply="false"
    @input="$emit('close')"
    @on-confirm="move">
    <NotificationBanner
      v-if="organizationItems.length === 0"
      variant="neutral"
      align="start"
      icon="info">
      {{ $t("share_menu.transfer.no_organization") }}
    </NotificationBanner>

    <template v-else>
      <div class="form-field flex col gap-small">
        <label>{{ $t("share_menu.transfer.organization_label") }}</label>
        <PopoverList
          :items="organizationItems"
          :value="organizationId"
          searchable
          full-width
          :overlay="false"
          :placeholder="$t('share_menu.transfer.organization_placeholder')"
          placeholderIcon="buildings"
          :aria-label="$t('share_menu.transfer.organization_label')"
          @input="selectOrganization" />
      </div>

      <template v-if="organizationId">
        <div class="form-field flex col gap-small">
          <label>{{ $t("share_menu.transfer.folder_label") }}</label>
          <FolderPickerField
            v-model="folderId"
            :folders="folders"
            :loading="loadingTarget"
            :title="$t('share_menu.transfer.folder_title')"
            :confirm-label="folderConfirmLabel" />
        </div>

        <div class="form-field flex col gap-small">
          <label>{{ $t("share_menu.transfer.members_right_label") }}</label>
          <p v-if="isPrivateFolder">
            {{ $t("share_menu.transfer.private_folder_hint") }}
          </p>
          <RightSelect v-else v-model="membersRight" />
        </div>

        <div class="form-field flex col gap-small">
          <label>{{ $t("share_menu.transfer.owner_label") }}</label>
          <ShareOwnerPicker
            v-model="ownerId"
            :members="members"
            :loading="loadingTarget" />
        </div>

        <NotificationBanner variant="warning" align="start" icon="warning">
          {{ $t("share_menu.transfer.move_warning") }}
        </NotificationBanner>
      </template>
    </template>
  </Modal>
</template>

<script>
import { mapGetters } from "vuex"

import { apiTransferConversations } from "@/api/studio-api/conversation.js"
import { apiGetOrganizationById } from "@/api/studio-api/organisation.js"
import { apiFetchFolders } from "@/api/studio-api/folder.js"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles.js"
import RIGHTS from "@/const/userRights.js"

import Modal from "@/components/molecules/Modal.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import FolderPickerField from "@/components/folderPicker/FolderPickerField.vue"
import RightSelect from "@/components/conversationShare/RightSelect.vue"
import ShareOwnerPicker from "@/components/conversationShare/ShareOwnerPicker.vue"

// Mount it with v-if: each opening starts afresh.
export default {
  name: "ModalMoveMediaToOrganization",
  components: {
    Modal,
    NotificationBanner,
    FolderPickerField,
    RightSelect,
    ShareOwnerPicker,
  },
  props: {
    conversations: { type: Array, required: true },
    // Organization the conversations leave
    sourceOrganizationId: { type: String, required: true },
  },
  data() {
    return {
      organizationId: null,
      folderId: null,
      membersRight: RIGHTS.READ,
      ownerId: null,
      folders: [],
      members: [],
      loadingTarget: false,
      saving: false,
    }
  },
  computed: {
    ...mapGetters("user", { userId: "getUserId" }),
    ...mapGetters("organizations", {
      organizations: "getOrganizationsWithUserContext",
    }),
    title() {
      const count = this.conversations.length
      return this.$tc("share_menu.transfer.move_title", count, { count })
    },
    // Where the user may add media, the organization of the media aside
    organizationItems() {
      return this.organizations
        .filter(
          (org) =>
            org.role >= ORGANIZATION_ROLES.UPLOADER &&
            org._id !== this.sourceOrganizationId,
        )
        .map((org) => ({
          value: org._id,
          name: org.displayName,
          icon: org.icon,
        }))
    },
    isPrivateFolder() {
      const folder = this.folders.find((f) => f._id === this.folderId)
      return folder?.visibility === "private"
    },
    canMove() {
      return Boolean(this.organizationId && this.ownerId) && !this.loadingTarget
    },
  },
  methods: {
    async selectOrganization(organizationId) {
      if (!organizationId || organizationId === this.organizationId) return
      this.organizationId = organizationId
      this.folderId = null
      this.ownerId = null
      this.loadingTarget = true
      const [organization, folders] = await Promise.all([
        apiGetOrganizationById(organizationId),
        apiFetchFolders(organizationId),
      ])
      // Another organization was picked meanwhile
      if (organizationId !== this.organizationId) return
      this.members = organization?.users ?? []
      this.folders = folders
      this.ownerId = this.userId
      this.loadingTarget = false
    },
    folderConfirmLabel(name) {
      return this.$t("folders.picker.move_confirm", { name })
    },
    async move() {
      if (!this.canMove || this.saving) return
      this.saving = true
      const payload = {
        conversationIds: this.conversations.map((c) => c._id),
        organizationId: this.organizationId,
        ownerId: this.ownerId,
        membersRight: this.membersRight,
      }
      if (this.folderId) payload.folderId = this.folderId
      const res = await apiTransferConversations(
        this.sourceOrganizationId,
        payload,
      )
      this.saving = false
      if (res?.status !== "success") {
        this.notify("error", this.$t("share_menu.transfer.error"))
        return
      }
      const count = this.conversations.length
      this.notify(
        "success",
        this.$tc("share_menu.transfer.moved", count, { count }),
      )
      this.$emit("moved", payload.conversationIds)
      this.$emit("close")
    },
    notify(type, message) {
      this.$store.dispatch("system/addNotification", { type, message })
    },
  },
}
</script>
