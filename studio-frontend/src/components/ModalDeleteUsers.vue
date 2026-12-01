<template>
  <Modal
    value
    @on-cancel="() => this.$emit('on-close')"
    @on-delete="deleteUsers"
    :title="title"
    withActionDelete
    :withActionApply="false"
    :textActionDelete="actionBtnLabel"
    size="sm">
    {{ $tc("modal_delete_users.content", selectedUsers.length) }}
  </Modal>
</template>
<script>
import { apiDeleteMultipleUsers } from "@/api/studio-api/admin.js"

import Modal from "@/components/molecules/Modal.vue"
import { bus } from "../main"

export default {
  props: {
    selectedUsers: {
      type: Array,
      required: true,
    },
  },
  data() {
    return {
      title: this.$tc("modal_delete_users.title", this.selectedUsers.length),
      actionBtnLabel: this.$tc(
        "modal_delete_users.action_btn",
        this.selectedUsers.length,
      ),
    }
  },
  methods: {
    async deleteUsers() {
      let req = await apiDeleteMultipleUsers(this.selectedUsers)

      if (req.status === "success") {
        this.$emit("on-confirm")
      } else {
        bus.$emit("app_notif", {
          status: "error",
          message: this.$tc(
            "modal_delete_users.error",
            this.selectedUsers.length,
          ),
        })
        this.$emit("on-close")
      }
    },
  },
  components: { Modal },
}
</script>
