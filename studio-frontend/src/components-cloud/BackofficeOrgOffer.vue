<template>
  <SettingsSection
    tag="form"
    :title="$t('billing.backoffice.offers.title')"
    :dirty="changed"
    :saving="busy"
    :invalid="isBlockedByStripe"
    @submit="apply"
    @reset="reset">
    <div class="flex col gap-small">
      <span class="field-label" aria-hidden="true">
        {{ $t("billing.backoffice.offers.label") }}
      </span>
      <div class="flex align-center gap-small wrap">
        <PopoverList
          :items="offerItems"
          v-model="values.offer"
          :aria-label="$t('billing.backoffice.offers.label')" />
        <BackofficeOrgOffersModal />
      </div>
    </div>
    <NotificationBanner
      v-if="isBlockedByStripe"
      variant="warning"
      icon="warning-circle"
      align="start">
      {{ $t("billing.backoffice.offers.stripe_blocks_change") }}
    </NotificationBanner>
    <template v-else>
      <BackofficeOrgOfferFields v-model="values" />
      <FormInput
        v-if="offerChanged"
        :field="reasonField"
        v-model="values.reason"
        :hint="$t('billing.backoffice.offers.reason_hint')" />
    </template>
  </SettingsSection>
</template>

<script>
import { bus } from "@/main.js"
import { apiAdminApplyOrgOffer } from "@/api/studio-api/cloud"
import { ORG_OFFERS } from "@/const/backofficeOrgOffers.js"
import { computeOrgOfferValues } from "@/tools/backoffice/computeOrgOfferValues.js"
import { computeOrgOfferSteps } from "@/tools/backoffice/computeOrgOfferSteps.js"
import { hasOrgOfferChanged } from "@/tools/backoffice/hasOrgOfferChanged.js"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import PopoverList from "@/components/atoms/PopoverList.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"
import FormInput from "@/components/molecules/FormInput.vue"
import EMPTY_FIELD from "@/const/emptyField"
import BackofficeOrgOffersModal from "./BackofficeOrgOffersModal.vue"
import BackofficeOrgOfferFields from "./BackofficeOrgOfferFields.vue"

// The offer of an organization (see ORG_OFFERS), chosen by the use case of the
// customer rather than by server mode. Emits updated after any change, so the
// parent reloads the billing, which resets the form.
export default {
  name: "BackofficeOrgOffer",
  components: {
    NotificationBanner,
    PopoverList,
    SettingsSection,
    FormInput,
    BackofficeOrgOffersModal,
    BackofficeOrgOfferFields,
  },
  props: {
    organizationId: { type: String, required: true },
    // GET /cloud/admin/orgs/:id
    billing: { type: Object, required: true },
  },
  data() {
    return {
      values: computeOrgOfferValues(this.billing),
      busy: false,
      reasonField: {
        ...EMPTY_FIELD,
        label: this.$t("billing.backoffice.offers.reason"),
      },
    }
  },
  watch: {
    billing() {
      this.reset()
    },
  },
  computed: {
    savedValues() {
      return computeOrgOfferValues(this.billing)
    },
    stripeSubscription() {
      const subscription = this.billing.subscription
      return subscription?.stripeSubscriptionId ? subscription : null
    },
    // Under a Stripe subscription, free is where the paying org stands
    offerItems() {
      return ORG_OFFERS.map((offer) => {
        const key =
          offer === "free" && this.stripeSubscription ? "free_stripe" : offer
        return {
          id: offer,
          name: this.$t(`billing.backoffice.offers.${key}.name`),
          description: this.$t(`billing.backoffice.offers.${key}.description`),
        }
      })
    },
    // An org Stripe bills changes offer elsewhere: only its subscription can
    // be left as it is (free)
    isBlockedByStripe() {
      return (
        !!this.stripeSubscription &&
        this.changed &&
        this.values.offer !== "free"
      )
    },
    // The reason is asked, and sent, on a change of offer only
    offerChanged() {
      return this.values.offer !== this.savedValues.offer
    },
    changed() {
      return hasOrgOfferChanged(this.savedValues, this.values)
    },
  },
  methods: {
    reset() {
      this.values = computeOrgOfferValues(this.billing)
    },
    async apply() {
      if (this.busy || !this.changed || this.isBlockedByStripe) return
      this.busy = true
      const steps = computeOrgOfferSteps({
        fromOffer: this.savedValues.offer,
        values: {
          ...this.values,
          reason: this.offerChanged ? this.values.reason : "",
        },
        hasStripeSubscription: !!this.stripeSubscription,
      })
      const result = await apiAdminApplyOrgOffer(this.organizationId, steps)
      this.busy = false
      if (result.applied) {
        this.notify("success", this.$t("billing.backoffice.saved"))
      } else {
        this.notify(
          "error",
          this.$t("billing.backoffice.offers.failed", {
            reason: result.reason,
          }),
        )
      }
      // Reloaded on a refusal too: an earlier step may have gone through
      this.$emit("updated")
    },
    notify(status, message) {
      bus.$emit("app_notif", { status, message })
    },
  },
}
</script>
