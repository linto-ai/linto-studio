<template>
  <fragment v-if="allowed"><slot /></fragment>
  <fragment v-else-if="$scopedSlots.locked">
    <slot name="locked" :plan="lockedPlan" :showUpgrade="showUpgrade" />
  </fragment>
  <fragment v-else-if="lockedPlaceholder">
    <div
      class="has-entitlement__locked flex col align-center justify-center gap-small">
      <ph-icon name="lock" size="lg" />
      <p>
        {{
          lockedPlan
            ? $t("billing.feature_locked_plan", {
                plan: lockedPlan.displayName,
              })
            : $t("billing.feature_locked")
        }}
      </p>
      <Button
        variant="primary"
        size="sm"
        :label="$t('billing.upgrade_cta')"
        @click="showUpgrade" />
    </div>
  </fragment>
</template>

<script>
import { Fragment } from "vue-fragment"
import { mapGetters, mapActions } from "vuex"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"

// Render the default slot only when the plan of `organizationId` grants
// `capability`. In non-cloud modes (premise / self-hosted) nothing is gated,
// so it always renders; neither for an organization without a store module
// (a conversation shared from an organization the user is not in): the app
// knows nothing of its plan, the server still decides. Locked fallback, in order of precedence:
//   #locked slot     — caller-defined replacement (e.g. a locked button/menu
//                       entry standing in for the real one); receives the
//                       cheapest plan that grants the capability as `plan`
//                       (null while the catalog is still loading, or if none
//                       does) and `showUpgrade` to open the upgrade modal.
//   lockedPlaceholder — generic icon+message+upgrade-button panel, for callers
//                       that just want "this is locked" with no custom layout.
//   neither           — renders nothing.
export default {
  name: "HasEntitlement",
  components: { Fragment },
  props: {
    capability: { type: String, required: true },
    // Organization whose plan decides (the conversation's, the settings'),
    // null while unknown
    organizationId: { type: String, default: null },
    lockedPlaceholder: { type: Boolean, default: false },
  },
  computed: {
    ...mapGetters("billing", ["plans", "planFor"]),
    ...mapGetters("apiStatus", ["isSaas"]),
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    allowed() {
      if (!this.isSaas || !this.org.isRegistered()) return true
      return this.org.get("billing/can")(this.capability)
    },
    lockedPlan() {
      return this.planFor(this.capability)
    },
  },
  watch: {
    // Only the current organization's plan is loaded by the menu: another
    // one would be judged on the catalog alone, as a free plan
    organizationId: {
      immediate: true,
      handler() {
        this.ensureUsageLoaded()
      },
    },
    // Fetch the catalog once, only when it's actually needed to name the
    // plan behind a lock (mirrors OnboardingWizard's own lazy load).
    allowed: {
      immediate: true,
      handler(value) {
        if (!value) this.ensurePlansLoaded()
      },
    },
  },
  methods: {
    ...mapActions("billing", ["fetchPlans", "openUpgradeModal"]),
    ensurePlansLoaded() {
      if (this.plans.length) return
      this.fetchPlans()
    },
    ensureUsageLoaded() {
      if (!this.isSaas || !this.org.isRegistered()) return
      if (this.org.get("billing/usage")) return
      this.org
        .dispatch("billing/fetchUsage")
        .catch((error) =>
          console.error("Organization usage load failed", error),
        )
    },
    // Same gating detail sendRequest dispatches on a 403 SAAS_FEATURE_LOCKED:
    // opens the onboarding/upgrade wizard (OnboardingWizard.vue, App.vue).
    showUpgrade() {
      this.openUpgradeModal({
        organizationId: this.organizationId,
        reason: {
          code: "SAAS_FEATURE_LOCKED",
          reason: "feature_disabled",
          capability: this.capability,
        },
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.has-entitlement__locked {
  // Fills the height of whatever container renders it (AppSettingsModal's
  // section has an explicit height, not auto), so justify-center actually
  // has room to center the icon/message/button vertically.
  height: 100%;
  box-sizing: border-box;
  padding: 1rem;
  text-align: center;
  color: var(--text-secondary);

  p {
    margin: 0;
  }
}
</style>
