<template>
  <!-- Free and comp have nothing to set -->
  <div
    v-if="value.offer === 'business_quote' || value.offer === 'managed'"
    class="flex col gap-medium">
    <template v-if="value.offer === 'business_quote'">
      <FormInput
        :field="fields.seats"
        :value="value.seats"
        :hint="$t('billing.backoffice.offers.seats_hint')"
        @input="update('seats', $event)" />
      <FormInput
        :field="fields.until"
        :value="value.until"
        :hint="$t('billing.backoffice.offers.until_hint')"
        @input="update('until', $event)" />
    </template>
    <FormInput
      v-if="value.offer === 'managed'"
      :field="fields.seatsMax"
      :value="value.seatsMax"
      :hint="$t('billing.backoffice.seats_max_hint')"
      @input="update('seatsMax', $event)" />
  </div>
</template>

<script>
import EMPTY_FIELD from "@/const/emptyField"
import { BUSINESS_QUOTE_MIN_SEATS } from "@/const/backofficeOrgOffers.js"
import FormInput from "@/components/molecules/FormInput.vue"

// Fields of the chosen offer, on the values of the offer form
// (computeOrgOfferValues), in v-model.
export default {
  name: "BackofficeOrgOfferFields",
  components: { FormInput },
  props: {
    value: { type: Object, required: true },
  },
  data() {
    return {
      fields: {
        seats: {
          ...EMPTY_FIELD,
          label: this.$t("billing.backoffice.seats"),
          type: "number",
          // Required: left empty, the server would fall back to the plan floor
          // and silently drop the seats of a running quote
          customParams: {
            min: BUSINESS_QUOTE_MIN_SEATS,
            step: 1,
            required: true,
          },
        },
        until: {
          ...EMPTY_FIELD,
          label: this.$t("billing.backoffice.offers.until"),
          type: "date",
          // A past day would end the plan at once: today at the earliest, a
          // UTC day like the end of day the payload sends
          customParams: { min: new Date().toISOString().slice(0, 10) },
        },
        seatsMax: {
          ...EMPTY_FIELD,
          label: this.$t("billing.backoffice.seats_max"),
          placeholder: this.$t("billing.backoffice.seats_max_none"),
          type: "number",
          customParams: { min: 1, step: 1 },
        },
      },
    }
  },
  methods: {
    update(key, fieldValue) {
      this.$emit("input", { ...this.value, [key]: fieldValue })
    },
  },
}
</script>
