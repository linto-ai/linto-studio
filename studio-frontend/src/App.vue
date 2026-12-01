<template>
  <div id="app">
    <div id="app-view" class="flex col flex1">
      <!-- <keep-alive>
        <router-view
          v-if="isAuthenticated"
          name="AppHeader"
          :currentOrganizationScope="currentOrganizationScope"
          :userInfo="user"
          :userOrganizations="userOrganizations"
          :currentOrganization="currentOrganization"></router-view> 
      </keep-alive> -->
      <div class="app-view-content flex col flex1">
        <router-view
          :key="$route.name"
          :userInfo="user"
          :userOrganizations="userOrganizations"
          :currentOrganizationScope="currentOrganizationScope"
          :currentOrganization="currentOrganization" />
      </div>
      <AppSettingsModal />
      <OnboardingWizard />
      <TranscriptionCreateModal />
      <PopupHost />
      <AppNotifications />
      <WebsocketStatusDot
        :status="$apiEventWS.state.status"
        @retry="$apiEventWS.retry()" />
    </div>
  </div>
</template>

<script>
import { mapActions, mapGetters } from "vuex"
import { bus } from "@/main"

import { customDebug } from "@/tools/customDebug.js"
import getCurrentTheme from "@/tools/getCurrentTheme.js"
import { getEnv } from "@/tools/getEnv"

import AppSettingsModal from "@/components/AppSettingsModal.vue"
import OnboardingWizard from "@/components/OnboardingWizard.vue"
import TranscriptionCreateModal from "@/components/transcriptionCreate/TranscriptionCreateModal.vue"
import PopupHost from "@/components/PopupHost.vue"
import AppNotifications from "@/components/AppNotifications.vue"
import WebsocketStatusDot from "@/components/atoms/WebsocketStatusDot.vue"

import "@/style/style.scss"

// Pre-register all theme styles for dynamic loading (Vite glob import)
const themeStyles = import.meta.glob("../themes/*/style/style.scss")

export default {
  props: {},
  data() {
    return {
      appDebug: customDebug("vue:debug:app"),
      noOrganization: false,
      loader: null,
    }
  },
  methods: {
    ...mapActions("user", ["fetchUser"]),
    ...mapActions("organizations", ["fetchOrganizations"]),
    ...mapActions("system", ["setIsMobile"]),
    _checkIsMobile() {
      this.setIsMobile(window.matchMedia(`(max-width: ${1100}px)`).matches)
    },
  },
  computed: {
    ...mapGetters("user", { user: "getUserInfos" }),
    ...mapGetters("system", { isLoading: "isLoading" }),
    ...mapGetters("organizations", {
      userOrganizations: "getOrganizationsAsArray",
      currentOrganization: "getCurrentOrganization",
    }),
    currentOrganizationScope: function () {
      return this.$route.params.organizationId
    },
    isPublicPage: function () {
      return this.$route.meta.public
    },
    isAuthenticated: function () {
      return this.$store.getters["auth/isLoggedIn"]
    },
    // The scope set by the router, without the default organization fallback
    // of getCurrentOrganizationScope: subscribing to it first, while the
    // route's organization is still loading, would watch a stale org.
    sessionsOrganizationId() {
      return this.$store.state.organizations.currentOrganizationScope
    },
  },
  beforeCreate() {
    // Load theme-specific styles dynamically
    const stylePath = `../${getCurrentTheme()["stylePath"]}`
    if (themeStyles[stylePath]) {
      themeStyles[stylePath]()
    }
  },
  mounted() {
    // notification usage
    // this.$store.dispatch("system/addNotification", {
    //   message: "Hello, world!",
    //   type: "success",
    //   timeout: 5000,
    // })

    this._checkIsMobile()
    this._onResize = () => {
      window.requestAnimationFrame(this._checkIsMobile)
    }
    window.addEventListener("resize", this._onResize, { passive: true })
    // keep compatibility with old notification system (don't use bus for new notifications)
    this._onAppNotif = (data) => {
      this.$store.dispatch("system/addNotification", {
        message: data.message,
        type: data.status,
        timeout: data.timeout ?? 5000,
        closable: !(data.cantBeClosed ?? false),
      })
    }
    bus.$on("app_notif", this._onAppNotif)

    if (this.isAuthenticated) {
      this.$apiEventWS.connect()
    }
  },
  // Only met on a hot reload in development: the listeners would otherwise
  // pile up, each notification then showing once more
  beforeDestroy() {
    bus.$off("app_notif", this._onAppNotif)
    window.removeEventListener("resize", this._onResize)
  },
  watch: {
    // One feed of the organization sessions for the whole app, following
    // the current organization: pages read the sessions store and never
    // subscribe themselves (public links use their own connection).
    sessionsOrganizationId: {
      handler(organizationId) {
        if (this.isAuthenticated && organizationId) {
          this.$apiEventWS.subscribeSessionsUpdate(organizationId)
        }
      },
      immediate: true,
    },
    isLoading: {
      handler(value) {
        if (value) {
          this.loader = this.$loading.show({
            // Optional parameters
            canCancel: true,
          })
        } else {
          this.loader.hide()
        }
      },
      immediate: true,
    },
  },
  components: {
    AppSettingsModal,
    OnboardingWizard,
    TranscriptionCreateModal,
    PopupHost,
    AppNotifications,
    WebsocketStatusDot,
  },
}
</script>
<style lang="scss">
// @use "@/style/style.scss";
// TODO: import from env variable instead of hardcoding
// @use "../themes/LinTO-green/style/style.scss" as style-theme;
</style>
