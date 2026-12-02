<template>
  <SettingsSection
    tag="form"
    :title="$t('user_settings.picture_label')"
    :dirty="picture.valid"
    :saving="saving"
    @submit="updateProfilPicture"
    @reset="resetPicture">
    <div class="flex align-center gap-medium">
      <UserAvatar :user="displayedUser" :size="100" />
      <input
        type="file"
        class="hidden"
        :id="fileInputId"
        ref="file"
        accept="image/png, image/jpeg, image/webp"
        v-on:change="handleFileUpload()" />
      <Button
        :html-for="fileInputId"
        variant="secondary"
        size="sm"
        :label="$t('user_settings.profile_avatar.profile_image_button')" />
    </div>
  </SettingsSection>
</template>
<script>
import { bus } from "@/main.js"
import { mapActions } from "vuex"

import UserAvatar from "@/components/atoms/UserAvatar.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"]

export default {
  props: {
    userInfo: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      fileInputId: `user-avatar-file-${this._uid}`,
      saving: false,
      picture: {
        value: "",
        error: null,
        valid: false,
        preview: null,
      },
    }
  },
  computed: {
    // The picked file (a blob: URL) shows in place of the saved picture
    // until it is uploaded.
    displayedUser() {
      if (!this.picture.preview) return this.userInfo
      return { ...this.userInfo, img: this.picture.preview }
    },
  },
  methods: {
    ...mapActions("user", ["updateUserImage"]),
    handleFileUpload() {
      this.picture.value = this.$refs.file.files[0]
      if (
        typeof this.picture.value !== "undefined" &&
        this.picture.value !== null &&
        !!this.picture.value.type
      ) {
        const type = this.picture.value.type
        if (ACCEPTED_TYPES.indexOf(type) >= 0) {
          this.picture.valid = true
          this.picture.error = null
          // add a preview of the image
          this.picture.preview = URL.createObjectURL(this.picture.value)
        } else {
          this.picture.valid = false
          this.picture.error = this.$t(
            "user_settings.profile_avatar.notif_unsupported_type",
          )
          bus.$emit("app_notif", {
            status: "error",
            message: this.picture.error,
          })
        }
      } else {
        this.picture.valid = false
        this.picture.error = "This field is required"
        this.picture.value = ""
      }
    },
    // Back to the saved picture; the same file can then be picked again
    resetPicture() {
      this.picture = { value: "", error: null, valid: false, preview: null }
      this.$refs.file.value = ""
    },
    async updateProfilPicture() {
      if (!this.picture.valid) return

      this.saving = true
      const req = await this.updateUserImage(this.picture.value)
      this.saving = false
      if (req.status === "success") {
        this.resetPicture()
        bus.$emit("app_notif", {
          status: "success",
          message: this.$t("user_notifications.profile_picture_updated"),
        })
      } else {
        let message = this.$t("user_settings.notif_error")
        if (req.error?.response?.status === 415) {
          message = this.$t(
            "user_settings.profile_avatar.notif_unsupported_type",
          )
        }
        bus.$emit("app_notif", {
          status: "error",
          message,
        })
      }
    },
  },
  components: {
    UserAvatar,
    SettingsSection,
  },
}
</script>
