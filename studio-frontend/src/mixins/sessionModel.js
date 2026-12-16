import isSessionStarted from "@/tools/session/isSessionStarted"
import { getEnv } from "@/tools/getEnv"
import { QUICK_SESSION_VISIBILITIES } from "@/const/sessionVisibility.js"

export const sessionModelMixin = {
  data() {
    return {}
  },
  computed: {
    name() {
      return this?.session?.name ?? ""
    },
    isQuickSession() {
      return QUICK_SESSION_VISIBILITIES.includes(this?.session?.visibility)
    },
    // What the screen shows: a quick session's name (@userId) is an internal
    // marker, never a title
    displayName() {
      return this.isQuickSession
        ? this.$t("quick_session.display_name")
        : this.name
    },
    id() {
      return this?.session?.id
    },
    startTime() {
      if (this?.session?.scheduleOn) {
        return new Date(this?.session?.scheduleOn)
      } else {
        return null
      }
    },
    endTime() {
      if (this?.session?.endOn) {
        return new Date(this?.session?.endOn)
      } else {
        return null
      }
    },
    startTimeFormatted() {
      const startTime = this?.session?.scheduleOn

      if (startTime) {
        const options = {
          month: "numeric",
          day: "numeric",
          hour: "numeric",
          minute: "numeric",
        }

        return new Date(startTime).toLocaleDateString(undefined, options)
      } else {
        return "–"
      }
    },
    endTimeFormatted() {
      const endTime = this?.session?.endOn

      if (endTime) {
        const options = {
          month: "numeric",
          day: "numeric",
          hour: "numeric",
          minute: "numeric",
        }

        return new Date(endTime).toLocaleDateString(undefined, options)
      } else {
        return "–"
      }
    },
    isPending() {
      return (
        this?.session?.status === "ready" ||
        this?.session?.status === "on_schedule"
      )
    },
    isStarted() {
      return isSessionStarted(this.session)
    },
    isActive() {
      return this?.session?.status === "active"
    },
    isPaused() {
      return this?.session?.status === "paused"
    },
    isTerminated() {
      return this?.session?.status === "terminated"
    },
    autoStart() {
      return this?.session?.autoStart ?? false
    },
    autoStop() {
      return this?.session?.autoEnd ?? false
    },
    publicLink() {
      const baseUrl = window.location.origin
      const name = this?.sessionAliases?.[0]?.name ?? this.id
      return `${baseUrl}/interface/${this.sessionOrganizationId}/sessions/${name}`
    },
    channels() {
      return this?.session?.channels ?? []
    },
    isPublic() {
      return this?.session?.visibility === "public"
    },
    visibility() {
      const baseVisibity = this?.session?.visibility ?? "private"
      if (baseVisibity === "public") {
        return this.sessionAliases?.[0]?.hasPassword ? "password" : "public"
      }
      return baseVisibity
    },
    sessionOrganizationId() {
      return this?.session?.organizationId
    },
    conversationId() {
      return this?.session?.conversationId
    },
    room() {
      return this.$t("session.room_undefined")
    },
    metadata() {
      return this?.session?.meta ?? {}
    },
    templateName() {
      return this?.session?.meta?.["@template"]?.name ?? null
    },
    templateId() {
      return this?.session?.meta?.["@template"]?.id ?? null
    },
    displayWatermark() {
      return this?.session?.meta?.["@watermark"]?.display ?? false
    },
    watermarkContent() {
      return (
        this?.session?.meta?.["@watermark"]?.content ??
        getEnv("VUE_APP_WATERMARK_CONTENT")
      )
    },
    watermarkFrequency() {
      return (
        this?.session?.meta?.["@watermark"]?.frequency ??
        Number(getEnv("VUE_APP_WATERMARK_FREQUENCY"))
      )
    },
    watermarkDuration() {
      return (
        this?.session?.meta?.["@watermark"]?.duration ??
        Number(getEnv("VUE_APP_WATERMARK_DURATION"))
      )
    },
    watermarkPinned() {
      return this?.session?.meta?.["@watermark"]?.pinned ?? false
    },
  },
  methods: {},
}
