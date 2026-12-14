import { ORGANIZATION_PERMISSIONS } from "@/const/organizationPermissions"

// Reading and building organization permission numbers, with no
// organization: for hosts that edit or show a permission number they are
// given (settings forms, selectors).
export const permissionFlagsMixin = {
  methods: {
    hasNoPermission(permission) {
      return permission === 0
    },
    hasPermission(userRight, desiredRight) {
      return (userRight & desiredRight) == desiredRight
    },
    hasUploadPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.UPLOAD)
    },
    hasSummaryPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.SUMMARY)
    },
    hasSessionPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.SESSION)
    },
    hasMicrophonePermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.MICROPHONE)
    },
    hasBotPermission(permission) {
      return this.hasPermission(permission, ORGANIZATION_PERMISSIONS.BOT)
    },
    hasSpeakerIdentificationPermission(permission) {
      return this.hasPermission(
        permission,
        ORGANIZATION_PERMISSIONS.SPEAKER_IDENTIFICATION,
      )
    },
    computePermissionsNumber({
      upload = false,
      summary = false,
      session = false,
      microphone = false,
      bot = false,
      speakerIdentification = false,
    }) {
      return (
        (upload ? ORGANIZATION_PERMISSIONS.UPLOAD : 0) +
        (summary ? ORGANIZATION_PERMISSIONS.SUMMARY : 0) +
        (session ? ORGANIZATION_PERMISSIONS.SESSION : 0) +
        (microphone ? ORGANIZATION_PERMISSIONS.MICROPHONE : 0) +
        (bot ? ORGANIZATION_PERMISSIONS.BOT : 0) +
        (speakerIdentification
          ? ORGANIZATION_PERMISSIONS.SPEAKER_IDENTIFICATION
          : 0)
      )
    },
  },
}
