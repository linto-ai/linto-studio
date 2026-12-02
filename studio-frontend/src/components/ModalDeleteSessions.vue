<template>
  <Modal
    value
    @on-cancel="() => this.$emit('on-close')"
    @on-delete="deleteSessions"
    :title="title"
    withActionDelete
    :withActionApply="false"
    :textActionDelete="actionBtnLabel"
    size="sm">
    {{ $tc("modal_delete_sessions.content", selectedSessions.length) }}
  </Modal>
</template>

<script>
import { apiAdminDeleteSession } from "@/api/studio-api/admin.js"
import bulkRequest from "@/tools/request/bulkRequest.js"
import { bus } from "@/main"

import Modal from "@/components/molecules/Modal.vue"

export default {
  props: {
    selectedSessions: {
      type: Array,
      required: true,
    },
  },
  data() {
    return {
      title: this.$tc(
        "modal_delete_sessions.title",
        this.selectedSessions.length,
      ),
      actionBtnLabel: this.$tc(
        "modal_delete_sessions.action_btn",
        this.selectedSessions.length,
      ),
    }
  },
  methods: {
    async deleteSessions() {
      const req = await bulkRequest(
        apiAdminDeleteSession,
        this.selectedSessions.map((id) => [id]),
        (count) => {
          bus.$emit("app_notif", {
            status: "loading",
            message: this.$i18n.t(
              "modal_delete_sessions.loading_notification",
              {
                count,
                total: this.selectedSessions.length,
              },
            ),
            cantBeClosed: false,
          })
        },
      )

      if (req.status === "success") {
        this.$emit("on-confirm")
        bus.$emit("app_notif", {
          status: "success",
          message: this.$i18n.tc(
            "modal_delete_sessions.success_notification",
            this.selectedSessions.length,
          ),
        })
      } else {
        bus.$emit("app_notif", {
          status: "error",
          message: this.$tc(
            "modal_delete_sessions.error",
            this.selectedSessions.length,
          ),
        })
        this.$emit("on-close")
      }
    },
  },
  components: { Modal },
}
</script>
