<template>
  <!-- Live minutes grant, with a mandatory reason (traced in the activity log) -->
  <SettingsSection
    class="bo-credits"
    :title="$t('billing.backoffice.credits_title')"
    :subtitle="$t('billing.backoffice.credits_hint')">
    <form class="flex align-end gap-small wrap" @submit.prevent="grantCredits">
      <FormInput :field="minutesField" v-model="minutesField.value" />
      <FormInput :field="reasonField" v-model="reasonField.value" />
      <Button
        type="submit"
        variant="primary"
        :loading="busy"
        :label="$t('billing.backoffice.credits_grant')" />
    </form>
    <table v-if="lots.length" class="bo-credits__lots">
      <thead>
        <tr>
          <th>{{ $t("billing.backoffice.lot_source") }}</th>
          <th>{{ $t("billing.backoffice.lot_minutes") }}</th>
          <th>{{ $t("billing.backoffice.lot_remaining") }}</th>
          <th>{{ $t("billing.backoffice.lot_expires") }}</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="lot in lots" :key="lot._id">
          <td>
            {{ lot.source }}<span v-if="lot.reason"> · {{ lot.reason }}</span>
          </td>
          <td>{{ formatMinutes(lot.minutes) }}</td>
          <td>{{ formatMinutes(lot.remaining) }}</td>
          <td>{{ formatDate(lot.expiresAt) }}</td>
          <td>
            <Alert
              v-if="isRefundable(lot)"
              type="danger"
              :title="$t('billing.backoffice.refund_confirm_title')"
              :message="
                $t('billing.backoffice.refund_confirm_body', {
                  minutes: formatMinutes(lot.minutes),
                })
              "
              :confirmText="$t('billing.backoffice.lot_refund')"
              :cancelText="$t('modal.cancel')"
              @confirm="refundLot(lot)">
              <Button
                size="sm"
                variant="text"
                intent="destructive"
                icon="arrow-u-up-left"
                :disabled="busy"
                :title="$t('billing.backoffice.lot_refund')"
                :aria-label="$t('billing.backoffice.lot_refund')" />
            </Alert>
          </td>
        </tr>
      </tbody>
    </table>
  </SettingsSection>
</template>

<script>
import { bus } from "@/main.js"
import { apiAdminGrantCredits, apiAdminRefundLot } from "@/api/studio-api/cloud"
import { formatDateOrDash } from "@/tools/date/formatDate"
import { formatMinutesDuration } from "@/tools/formatMinutesDuration"
import EMPTY_FIELD from "@/const/emptyField"
import Alert from "@/components/atoms/Alert.vue"
import FormInput from "@/components/molecules/FormInput.vue"
import SettingsSection from "@/components/molecules/SettingsSection.vue"

// Live minutes of an organization: grant some, refund a pack paid at Stripe.
// Emits updated after any change, so the parent reloads the lots.
export default {
  name: "BackofficeOrgLiveCredits",
  components: { Alert, FormInput, SettingsSection },
  props: {
    organizationId: { type: String, required: true },
    lots: { type: Array, required: true },
  },
  data() {
    return {
      busy: false,
      minutesField: {
        ...EMPTY_FIELD,
        label: this.$t("billing.backoffice.credits_minutes"),
        type: "number",
        customParams: { min: 1, max: 1000000, step: 1, required: true },
      },
      // The server asks for 3 characters at least
      reasonField: {
        ...EMPTY_FIELD,
        label: this.$t("billing.backoffice.credits_reason"),
        customParams: { minlength: 3, maxlength: 500, required: true },
      },
    }
  },
  methods: {
    async grantCredits() {
      if (this.busy) return
      this.busy = true
      const res = await apiAdminGrantCredits(
        this.organizationId,
        {
          minutes: Number(this.minutesField.value),
          reason: this.reasonField.value.trim(),
        },
        { message: this.$t("billing.backoffice.saved") },
      )
      this.busy = false
      if (res && res.granted) {
        this.minutesField.value = ""
        this.reasonField.value = ""
      }
      this.$emit("updated")
    },
    // Only a pack actually paid at Stripe can be given back.
    isRefundable(lot) {
      return lot.source === "stripe" && !!lot.ref?.stripePaymentIntentId
    },
    async refundLot(lot) {
      this.busy = true
      const res = await apiAdminRefundLot(this.organizationId, lot._id)
      this.busy = false
      if (res && res.refunded) {
        this.notify("success", this.$t("billing.backoffice.refund_done"))
      } else {
        this.notify(
          "error",
          this.$t("billing.backoffice.refund_failed", {
            reason: res?.reason || "unknown",
          }),
        )
      }
      this.$emit("updated")
    },
    notify(status, message) {
      bus.$emit("app_notif", { status, message })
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
.bo-credits {
  &__lots {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.85rem;
    th,
    td {
      text-align: left;
      padding: 0.35em 0.5em;
      border-bottom: 1px solid var(--neutral-20);
    }
    th {
      color: var(--neutral-60);
      font-weight: 600;
      font-size: 0.76rem;
    }
  }
}
</style>
