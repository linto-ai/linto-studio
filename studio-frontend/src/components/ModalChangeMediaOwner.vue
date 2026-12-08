<template>
  <Modal
    :value="true"
    :title="title"
    size="sm"
    :textActionApply="$t('share_menu.transfer.change_owner_action')"
    iconActionApply="user-switch"
    :disabledActionApply="!ownerId"
    :loading="saving"
    :closeOnApply="false"
    @input="$emit('close')"
    @on-confirm="changeOwner">
    <div class="form-field flex col gap-small">
      <label>{{ $t("share_menu.transfer.new_owner_label") }}</label>
      <ShareOwnerPicker
        v-model="ownerId"
        :members="candidates"
        :loading="loadingMembers" />
    </div>
    <p>{{ $t("share_menu.transfer.change_owner_hint") }}</p>
  </Modal>
</template>

<script>
import { mapGetters } from "vuex"

import { apiTransferConversations } from "@/api/studio-api/conversation.js"
import { apiGetOrganizationById } from "@/api/studio-api/organisation.js"

import Modal from "@/components/molecules/Modal.vue"
import ShareOwnerPicker from "@/components/conversationShare/ShareOwnerPicker.vue"

// Mount it with v-if: each opening starts afresh.
export default {
  name: "ModalChangeMediaOwner",
  components: { Modal, ShareOwnerPicker },
  props: {
    conversations: { type: Array, required: true },
    // Organization of the conversations
    organizationId: { type: String, required: true },
    // Owner shared by the conversations, null when they differ
    currentOwnerId: { type: String, default: null },
  },
  data() {
    return {
      ownerId: null,
      members: [],
      loadingMembers: true,
      saving: false,
    }
  },
  computed: {
    ...mapGetters("organizations", {
      currentOrganizationId: "getCurrentOrganizationScope",
      currentOrganizationUsers: "getCurrentOrganizationUsers",
    }),
    title() {
      const count = this.conversations.length
      return this.$tc("share_menu.transfer.change_owner_title", count, {
        count,
      })
    },
    candidates() {
      return this.members.filter((user) => user._id !== this.currentOwnerId)
    },
  },
  mounted() {
    this.loadMembers()
  },
  methods: {
    // The store already holds the members of the current organization
    async loadMembers() {
      if (this.organizationId === this.currentOrganizationId) {
        this.members = this.currentOrganizationUsers
      } else {
        const organization = await apiGetOrganizationById(this.organizationId)
        this.members = organization?.users ?? []
      }
      this.loadingMembers = false
    },
    async changeOwner() {
      if (!this.ownerId || this.saving) return
      this.saving = true
      const res = await apiTransferConversations(this.organizationId, {
        conversationIds: this.conversations.map((c) => c._id),
        ownerId: this.ownerId,
      })
      this.saving = false
      if (res?.status !== "success") {
        this.notify("error", this.$t("share_menu.transfer.error"))
        return
      }
      this.notify("success", this.$t("share_menu.transfer.owner_changed"))
      this.$emit("changed", this.ownerId)
      this.$emit("close")
    },
    notify(type, message) {
      this.$store.dispatch("system/addNotification", { type, message })
    },
  },
}
</script>
