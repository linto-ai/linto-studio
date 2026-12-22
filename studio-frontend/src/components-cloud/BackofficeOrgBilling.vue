<template>
  <SettingsSection class="bo-billing" :title="$t('billing.backoffice.title')">
    <NotificationBanner
      v-if="loadFailed"
      variant="error"
      icon="warning-circle"
      align="start">
      {{ $t("billing.backoffice.load_error") }}
    </NotificationBanner>

    <div v-if="billing" class="bo-billing__grid">
      <div class="bo-billing__row">
        <span class="bo-billing__k">{{ $t("billing.backoffice.plan") }}</span>
        <strong class="bo-billing__v">{{ offerName }}</strong>
      </div>
      <div class="bo-billing__row">
        <span class="bo-billing__k">{{ $t("billing.backoffice.seats") }}</span>
        <span class="bo-billing__v">{{ billing.seats }}</span>
      </div>
      <div class="bo-billing__row" v-if="offer === 'managed'">
        <span class="bo-billing__k">{{
          $t("billing.backoffice.seats_max")
        }}</span>
        <span class="bo-billing__v">
          {{ billing.seatsMax ?? $t("billing.backoffice.seats_max_none") }}
        </span>
      </div>
      <div class="bo-billing__row" v-if="offer === 'business_quote'">
        <span class="bo-billing__k">{{
          $t("billing.backoffice.offers.until")
        }}</span>
        <time v-if="validUntil" class="bo-billing__v" :datetime="validUntil">{{
          formatUtcDay(validUntil, $i18n.locale)
        }}</time>
        <span v-else class="bo-billing__v">{{
          $t("billing.backoffice.offers.open_ended")
        }}</span>
      </div>
      <div class="bo-billing__row" v-if="subscription">
        <span class="bo-billing__k">{{ $t("billing.backoffice.status") }}</span>
        <span class="bo-billing__v">
          {{ subscription.status }}
          <template v-if="subscription.cancelAtPeriodEnd">
            · {{ $t("billing.backoffice.cancel_scheduled") }}
          </template>
        </span>
      </div>
      <div class="bo-billing__row" v-if="subscription?.currentPeriodEnd">
        <span class="bo-billing__k">{{
          $t(
            subscription.cancelAtPeriodEnd
              ? "billing.backoffice.stripe_ends"
              : "billing.backoffice.renews",
          )
        }}</span>
        <time class="bo-billing__v" :datetime="subscription.currentPeriodEnd">{{
          formatDate(subscription.currentPeriodEnd)
        }}</time>
      </div>
      <div class="bo-billing__row" v-for="m in meters" :key="m.key">
        <span class="bo-billing__k">{{ $t(m.label) }}</span>
        <span class="bo-billing__v">
          {{ fmt(m, m.used) }} / {{ m.limit == null ? "∞" : fmt(m, m.limit) }}
        </span>
      </div>
      <div class="bo-billing__row" v-if="live">
        <span class="bo-billing__k">{{
          $t("billing.backoffice.live_balance")
        }}</span>
        <span class="bo-billing__v">
          {{ live.unmetered ? "∞" : formatMinutes(live.balance) }}
        </span>
      </div>
    </div>

    <NotificationBanner
      v-if="locked"
      variant="warning"
      icon="warning-circle"
      align="start">
      {{ $t("billing.team_plan_required") }}
    </NotificationBanner>
  </SettingsSection>
</template>

<script>
import { formatDateOrDash } from "@/tools/date/formatDate"
import { formatUtcDay } from "@/tools/date/formatUtcDay.js"
import { formatMinutesDuration } from "@/tools/formatMinutesDuration"
import { computeOrgOffer } from "@/tools/backoffice/computeOrgOffer.js"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

const METER_LABEL = {
  "import.minutes": "billing.meter.import",
  "ai.credits": "billing.meter.ai",
  "api.calls": "billing.meter.api",
}

// What an organization has and consumes, read only
export default {
  name: "BackofficeOrgBilling",
  components: {
    NotificationBanner,
    SettingsSection,
  },
  props: {
    // GET /cloud/admin/orgs/:id, null until loaded or when it failed
    billing: { type: Object, default: null },
    loadFailed: { type: Boolean, default: false },
  },
  computed: {
    offer() {
      return this.billing ? computeOrgOffer(this.billing) : null
    },
    // A free org shows its plan, Stripe or not: free_payg, premium, business
    offerName() {
      if (this.offer === "free") return this.billing.planKey
      return this.$t(`billing.backoffice.offers.${this.offer}.name`)
    },
    subscription() {
      return this.billing?.subscription || null
    },
    validUntil() {
      return this.subscription?.validUntil || null
    },
    meters() {
      const caps = this.billing?.usage?.capabilities || {}
      return Object.entries(caps)
        .filter(([, c]) => c && c.type === "quota")
        .map(([key, c]) => ({
          key,
          label: METER_LABEL[key] || key,
          used: c.used,
          limit: c.limit,
          unit: c.unit,
        }))
    },
    live() {
      return this.billing?.usage?.live || null
    },
    // A team org whose plan no longer grants collaboration: every gated call is
    // refused server-side until it is back on a team plan.
    locked() {
      return this.billing?.usage?.locked === true
    },
  },
  methods: {
    formatUtcDay,
    fmt(m, v) {
      return m.unit === "minutes" ? this.formatMinutes(v) : v
    },
    formatMinutes(minutes) {
      return formatMinutesDuration(minutes)
    },
    formatDate(iso) {
      return formatDateOrDash(iso, this.$i18n?.locale)
    },
  },
}
</script>

<style lang="scss" scoped>
.bo-billing {
  &__grid {
    border: 1px solid var(--neutral-30);
    border-radius: 8px;
    padding: 0.5em 1em;
  }
  &__row {
    display: flex;
    justify-content: space-between;
    padding: 0.4em 0;
    border-bottom: 1px solid var(--neutral-20);
    font-size: 0.9rem;
    &:last-child {
      border-bottom: none;
    }
  }
  &__k {
    color: var(--neutral-70);
  }
  &__v {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}
</style>
