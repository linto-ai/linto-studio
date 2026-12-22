import { ORGANIZATION_ROLES } from "@/const/organizationRoles"
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"
import { refreshLiveCredit } from "@/mobile/services/billing/refreshLiveCredit.js"
import { waitForLiveCredit } from "@/mobile/services/billing/waitForLiveCredit.js"
import { computeCheckoutReturn } from "@/tools/billing/computeCheckoutReturn"
import { computeCheckoutReturnUrl } from "@/tools/billing/computeCheckoutReturnUrl"
import { isLiveCreditBelowAdmission } from "@/tools/billing/isLiveCreditBelowAdmission"
import { computePackGroups } from "@/tools/billing/pack/computePackGroups"
import { IS_NATIVE_APP } from "@/mobile/const/appTarget.js"
import { leavePageFor } from "@/tools/leavePageFor"

// The organization's prepaid live minutes on the live pages (preparation,
// running live): the balance and the live packs an admin may buy (Stripe
// Checkout, back on the same page: see consumeCreditsCheckoutReturn). Not
// in the native app: store rules on payments, and Checkout could not come
// back to the app; admins are sent to the desktop app instead.
// Expects liveOrganizationId from the host, which loads what it shows.
export const liveCreditMixin = {
  data() {
    return {
      liveCreditLoading: true,
      buyingPack: false,
      packSheetOpen: false,
    }
  },
  computed: {
    // The store module of the live's organization, which holds its billing
    liveOrganizationStore() {
      return createOrganizationStoreAccessor(
        this.$store,
        this.liveOrganizationId,
      )
    },
    // The prepaid live minutes, when the instance counts them (cloud, metered
    // organization); null otherwise
    meteredLive() {
      const live = this.liveOrganizationStore.get("billing/live", null)
      return live && !live.unmetered ? live : null
    },
    // Too few minutes left to start a live, even without translation
    liveCreditExhausted() {
      return isLiveCreditBelowAdmission(this.meteredLive)
    },
    // Only an admin pays: the server refuses a checkout to anyone else. The
    // role is read in the live's organization, which may not be the
    // workspace's (a quick session runs in its own organization).
    isOrganizationAdmin() {
      return (
        this.$store.getters["organizations/getRoleInOrganization"](
          this.liveOrganizationId,
        ) === ORGANIZATION_ROLES.ADMINISTRATOR
      )
    },
    // Live packs of the organization's plan, smallest first
    livePacks() {
      const groups = computePackGroups(
        this.liveOrganizationStore.get("billing/purchasablePacks", []),
      )
      return groups.find((group) => group.kind === "live")?.packs ?? []
    },
    canBuyLivePack() {
      return (
        !IS_NATIVE_APP && this.isOrganizationAdmin && this.livePacks.length > 0
      )
    },
    // Who to turn to when the minutes cannot be bought here
    liveRechargeHint() {
      return IS_NATIVE_APP && this.isOrganizationAdmin
        ? this.$t("mobile.live.recharge_on_desktop")
        : this.$t("mobile.live.ask_admin")
    },
  },
  methods: {
    // The balance and the pack catalog. The catalog is loaded whatever the
    // role: who may buy is decided when it is shown, not now.
    loadLiveCredit() {
      if (!this.$store.getters["apiStatus/isSaas"]) return null
      return Promise.all([
        refreshLiveCredit(this.$store, this.liveOrganizationId),
        this.loadLivePacks(),
      ])
    },
    async loadLivePacks() {
      if (IS_NATIVE_APP || !this.$store.getters["apiStatus/isSaas"]) return null
      const organizationStore = await ensureOrganizationStore(
        this.$store,
        this.liveOrganizationId,
      )
      return organizationStore.dispatch("billing/loadPackCatalog")
    },
    async buyLivePack(packKey) {
      this.buyingPack = true
      const checkoutUrl = await this.liveOrganizationStore
        .dispatch("billing/startPackCheckout", {
          packKey,
          returnUrl: computeCheckoutReturnUrl(window.location.href),
        })
        .catch((error) => {
          console.error("Pack checkout failed", error)
          return null
        })
      if (checkoutUrl) {
        await leavePageFor(checkoutUrl)
      } else {
        this.$store.dispatch(
          "system/showError",
          this.$t("mobile.live.buy_failed"),
        )
      }
      this.buyingPack = false
    },
    // Back from a pack Stripe Checkout (?type=credits&status=…): tells the
    // outcome once, drops the status from the URL so a reload does not
    // repeat it, and after a payment waits until the live block passes
    // `isCredited` (see waitForLiveCredit). Resolves at once when the page
    // is not such a return.
    async consumeCreditsCheckoutReturn(isCredited) {
      const checkoutReturn = computeCheckoutReturn(this.$route.query)
      if (checkoutReturn?.type !== "credits") return
      this.$router.replace({ query: checkoutReturn.query }).catch(() => {})
      if (checkoutReturn.status !== "success") {
        this.$store.dispatch(
          "system/showInfo",
          this.$t("billing.settings.pack_cancelled"),
        )
        return
      }
      this.$store.dispatch(
        "system/showSuccess",
        this.$t("billing.settings.pack_bought"),
      )
      await waitForLiveCredit(this.$store, this.liveOrganizationId, {
        isCredited,
        isCancelled: () => this._isDestroyed,
      })
    },
  },
}
