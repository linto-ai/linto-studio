import { DEFAULT_SECURITY_LEVEL } from "@/const/securityLevels"

/**
 * Exposes the security-level floor enforced by the host's organization: the
 * host declares `organizationId` (a prop, or a computed returning the active
 * organization or an object's).
 *
 * Host component must provide a local `securityLevel` (the level selected
 * for the conversation/session).
 * `effectiveSecurityLevel` is the stricter of the organization floor and the
 * selected level, and should be used to filter the listed transcriber profiles
 * and transcription/LLM services.
 */
export const organizationSecurityLevelMixin = {
  created() {
    if (import.meta.env.DEV && !("organizationId" in this)) {
      console.error(
        `[organizationSecurityLevel] ${this.$options.name ?? this.$options.__file ?? "a component"} declares no organizationId`,
      )
    }
  },
  computed: {
    organizationSecurityLevel() {
      const organization = this.$store.getters[
        "organizations/getOrganizationById"
      ](this.organizationId)
      return organization?.securityLevel ?? DEFAULT_SECURITY_LEVEL
    },
    effectiveSecurityLevel() {
      return Math.max(
        this.organizationSecurityLevel,
        this.securityLevel ?? DEFAULT_SECURITY_LEVEL,
      )
    },
  },
  watch: {
    // Keep the selected level at or above the organization floor (covers the
    // case where the organization loads after the component is created).
    // Note: the watcher and `effectiveSecurityLevel` are intentionally both
    // kept — the watcher fixes the selector's v-model state, while the
    // computed still guards downstream filtering when `securityLevel` is set
    // programmatically below the floor (e.g. restoring a saved template).
    organizationSecurityLevel: {
      immediate: true,
      handler(orgLevel) {
        if ((this.securityLevel ?? DEFAULT_SECURITY_LEVEL) < orgLevel) {
          this.securityLevel = orgLevel
        }
      },
    },
  },
}
