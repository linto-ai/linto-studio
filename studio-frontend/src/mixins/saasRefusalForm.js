import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { computeSaasRefusal } from "@/tools/billing/computeSaasRefusal"
import { formatFullDate } from "@/tools/date/formatFullDate"

// State of a form refused by the SaaS (402/403): the raw response body set by
// the form, and what to show for it (SaasRefusalMessage above the submit row,
// SaasRefusalAction beside the submit button). While a purchase can lift the
// refusal, it becomes the primary action and the submit button steps back.
// The plan read is the one of the form's organization (organizationId, see
// organizationStoreMixin).
export const saasRefusalFormMixin = {
  mixins: [orgaRoleMixin, organizationStoreMixin],
  data() {
    return {
      // Response body of the refused request, null when nothing is refused
      saasRefusal: null,
    }
  },
  computed: {
    saasRefusalView() {
      return computeSaasRefusal(this.saasRefusalToShow, {
        isAdmin: this.isAdmin,
        // Premium, the one self-serve upgrade, is sold to personal orgs only
        canBuyPlan:
          this.org.get("billing/isFree", false) &&
          this.org.get("organization")?.personal === true,
        fileName: this.saasRefusalFileName,
        importResetLabel: this.saasRefusalResetLabel,
      })
    },
    hasSaasRefusalPurchase() {
      const action = this.saasRefusalView?.action
      return action === "buy_pack" || action === "plans"
    },
    // A form that can foresee a refusal overrides it.
    saasRefusalToShow() {
      return this.saasRefusal
    },
    // The refused file, worth naming only among several: a form uploading
    // files overrides it.
    saasRefusalFileName() {
      return null
    },
    saasRefusalResetLabel() {
      const meter = this.org
        .get("billing/meters", [])
        .find((m) => m.key === "import.minutes")
      return meter?.resetAt
        ? formatFullDate(meter.resetAt, this.$i18n.locale)
        : null
    },
  },
}
