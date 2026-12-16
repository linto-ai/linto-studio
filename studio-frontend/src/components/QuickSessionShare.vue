<template>
  <div>
    <ShareButton :isPublic="isPublic" @click="isModalOpen = true" />
    <Modal
      v-model="isModalOpen"
      :title="$t('quick_session.share.modal_title')"
      :withActions="false">
      <div class="flex col gap-medium">
        <div class="flex col gap-small">
          <div class="flex align-center gap-medium">
            <label :for="switchId" class="quick-session-share__label flex1">
              {{ $t("quick_session.share.public_access_label") }}
            </label>
            <SwitchInput
              :id="switchId"
              :value="isPublic"
              :disabled="isUpdating"
              @input="switchVisibility" />
          </div>
          <p class="quick-session-share__description">
            {{ $t("quick_session.share.public_access_description") }}
          </p>
        </div>
        <SessionShareLink :link="publicLink" />
      </div>
    </Modal>
  </div>
</template>

<script>
import Modal from "@/components/molecules/Modal.vue"
import ShareButton from "@/components/molecules/ShareButton.vue"
import SessionShareLink from "@/components/molecules/SessionShareLink.vue"
import SwitchInput from "@/components/atoms/SwitchInput.vue"
import { generateId } from "@/tools/generateId.js"
import { SESSION_VISIBILITY } from "@/const/sessionVisibility.js"

// Share button of the quick session page: makes the session public (anyone
// with the link follows it live, signed in or not) or private again.
export default {
  name: "QuickSessionShare",
  props: {
    session: { type: Object, required: true },
  },
  data() {
    return {
      isModalOpen: false,
      isUpdating: false,
      switchId: generateId(),
    }
  },
  computed: {
    isPublic() {
      return this.session.visibility === SESSION_VISIBILITY.QUICK_PUBLIC
    },
    // Not the member page: whoever opens the link sees what a visitor sees
    publicLink() {
      const { href } = this.$router.resolve({
        name: "session public view",
        params: { sessionId: this.session.id },
      })
      return `${window.location.origin}${href}`
    },
  },
  methods: {
    async switchVisibility() {
      this.isUpdating = true
      const isUpdated = await this.$store.dispatch(
        "quickSession/switchQuickSessionVisibility",
      )
      this.isUpdating = false
      this.notifyVisibilityUpdate(isUpdated)
    },
    notifyVisibilityUpdate(isUpdated) {
      if (!isUpdated) {
        this.$store.dispatch(
          "system/showError",
          this.$t("quick_session.share.update_error"),
        )
      } else if (this.isPublic) {
        this.$store.dispatch(
          "system/showSuccess",
          this.$t("quick_session.share.now_public"),
        )
      } else {
        this.$store.dispatch(
          "system/showSuccess",
          this.$t("quick_session.share.now_private"),
        )
      }
    },
  },
  components: { Modal, ShareButton, SessionShareLink, SwitchInput },
}
</script>

<style scoped>
.quick-session-share__label {
  font-weight: 600;
}

.quick-session-share__description {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--text-secondary);
}
</style>
