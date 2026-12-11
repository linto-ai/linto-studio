<template>
  <PackPickerModal
    v-model="isOpen"
    :packs="offeredPacks"
    :loading="isLoadingCatalog || isRedirecting"
    @submit="buyPack" />
</template>

<script>
import PackPickerModal from "@/components-cloud/PackPickerModal.vue"
import { computeCheckoutReturnUrl } from "@/tools/billing/computeCheckoutReturnUrl"
import { leavePageFor } from "@/tools/leavePageFor"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"

// Buys a prepaid pack from anywhere: picks it, then leaves for the Stripe
// Checkout, which comes back to returnUrl (the router tells the outcome).
// Emits cancel when closed without leaving for the payment page.
export default {
  name: "PackPurchaseModal",
  components: { PackPickerModal },
  props: {
    value: { type: Boolean, default: false },
    // Organization the pack is bought for
    organizationId: { type: String, required: true },
    // Kind of pack offered (live, transcription), every kind when null
    kind: { type: String, default: null },
    // Where Stripe sends the browser back to, the current page when null
    returnUrl: { type: String, default: null },
  },
  data() {
    return {
      isLoadingCatalog: false,
      // Kept open on the way to Stripe: the page is about to be left
      isRedirecting: false,
    }
  },
  computed: {
    // The organization of the prop, not the route's: a live may run in
    // another organization than the page's
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    ...mapOrgGetters({
      purchasablePacks: { name: "billing/purchasablePacks", fallback: [] },
    }),
    offeredPacks() {
      if (!this.kind) return this.purchasablePacks
      return this.purchasablePacks.filter((pack) => pack.kind === this.kind)
    },
    isOpen: {
      get() {
        return this.value || this.isRedirecting
      },
      set(isOpen) {
        if (this.isRedirecting) return
        this.$emit("input", isOpen)
        if (!isOpen) this.$emit("cancel")
      },
    },
  },
  watch: {
    value: {
      handler(isOpen) {
        if (isOpen) this.loadCatalog()
      },
      immediate: true,
    },
  },
  methods: {
    ...mapOrgActions({ startPackCheckout: "billing/startPackCheckout" }),
    async loadCatalog() {
      this.isLoadingCatalog = true
      try {
        // A live may run in an organization none of whose pages was visited
        const organizationStore = await ensureOrganizationStore(
          this.$store,
          this.organizationId,
        )
        await organizationStore.dispatch("billing/loadPackCatalog")
      } catch (error) {
        console.error("Pack catalog load failed", error)
      }
      this.isLoadingCatalog = false
    },
    async buyPack(packKey) {
      this.isRedirecting = true
      const checkoutUrl = await this.startPackCheckout({
        packKey,
        returnUrl:
          this.returnUrl ?? computeCheckoutReturnUrl(window.location.href),
      }).catch((error) => {
        console.error("Pack checkout failed", error)
        return null
      })
      if (checkoutUrl) {
        await leavePageFor(checkoutUrl)
        this.isRedirecting = false
        return
      }
      this.isRedirecting = false
      this.$store.dispatch(
        "system/showError",
        this.$t("billing.settings.stripe_error"),
      )
      this.$emit("input", false)
      this.$emit("cancel")
    },
  },
}
</script>
