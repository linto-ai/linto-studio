<template>
  <div class="menu-org-switcher flex row align-center gap-small flex1">
    <button
      type="button"
      class="menu-org-switcher__trigger flex1 flex row align-center gap-small custom"
      :aria-label="$t('modal_switch_org.title')"
      @click="modalOrgSelector = true">
      <UserAvatar :user="userInfo" size="lg" />
      <span class="menu-org-switcher__info flex col flex1">
        <span
          class="menu-org-switcher__org-line flex row align-center gap-small">
          <span class="menu-org-switcher__org-name">{{ orgName }}</span>
          <IsCloud>
            <Chip
              v-if="isFree && !isUnmetered && !locked"
              :value="planLabel"
              class="menu-org-switcher__plan" />
          </IsCloud>
        </span>
        <span class="menu-org-switcher__role">{{ currentRoleToString }}</span>
      </span>
      <ph-icon name="caret-up-down" size="sm" color="neutral" weight="bold" />
    </button>
    <Button
      icon="gear"
      variant="transparent"
      color="neutral"
      :aria-label="$t('app_settings_modal.title')"
      @click="openSettingsModal"></Button>

    <ModalSwitchOrg
      v-model="modalOrgSelector"
      :currentOrganizationId="organizationId"
      @close="modalOrgSelector = false" />
  </div>
</template>

<script>
import { mapGetters } from "vuex"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import UserAvatar from "@/components/atoms/UserAvatar.vue"
import Chip from "@/components/atoms/Chip.vue"
import IsCloud from "@/components/atoms/IsCloud.vue"
import ModalSwitchOrg from "@/components/ModalSwitchOrg.vue"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
// Button is registered globally by the atoms plugin (components/atoms/index.js).

export default {
  name: "MenuOrgSwitcher",
  components: { UserAvatar, Chip, IsCloud, ModalSwitchOrg },
  mixins: [orgaRoleMixin, organizationStoreMixin],
  data() {
    return {
      modalOrgSelector: false,
    }
  },
  computed: {
    ...mapGetters("user", { userInfo: "getUserInfos" }),
    // The menu shows on org-less pages too (user settings): the default
    // organization there
    organizationId() {
      return (
        this.$route.params.organizationId ??
        this.$store.getters["organizations/getDefaultOrganizationId"]
      )
    },
    ...mapOrgGetters({
      orgName: { name: "displayName", fallback: "" },
      planLabel: { name: "billing/planLabel", fallback: "" },
      isFree: { name: "billing/isFree", fallback: true },
      isUnmetered: { name: "billing/isUnmetered", fallback: false },
      // A locked org has no plan to show: it reads as Free but is not
      locked: { name: "billing/locked", fallback: false },
    }),
    // Same check as IsCloud.vue/HasEntitlement.vue: avoids a wasted
    // /cloud/plans call on self-hosted deployments.
    isCloudMode() {
      return this.$store.getters["apiStatus/isSaas"]
    },
  },
  watch: {
    // The plan chip needs the billing catalog + this org's usage; nothing else
    // fetches it now that SaasUsageFooter is gone from the menu footer.
    organizationId() {
      this.loadBilling()
    },
  },
  mounted() {
    this.loadBilling()
  },
  methods: {
    ...mapOrgActions({ refreshBilling: "billing/refresh" }),
    loadBilling() {
      if (!this.isCloudMode || !this.organizationId) return
      this.refreshBilling().catch((error) =>
        console.error("Organization billing load failed", error),
      )
    },
    openSettingsModal() {
      this.$store.dispatch("settings/setModalOpen", true)
    },
  },
}
</script>

<style lang="scss" scoped>
.menu-org-switcher {
  padding: 0.5rem 1rem;
}

.menu-org-switcher__trigger {
  background: none;
  border: none;
  padding: 0;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  min-width: 0;
  overflow: hidden;

  &:hover {
    background-color: var(--primary-soft);
  }
}

.menu-org-switcher__info {
  min-width: 0;
  line-height: 1.2;
}

.menu-org-switcher__org-line {
  min-width: 0;
}

.menu-org-switcher__org-name {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.menu-org-switcher__plan {
  flex-shrink: 0;
}

.menu-org-switcher__role {
  font-size: var(--text-sm);
  color: var(--text-secondary);
}
</style>
