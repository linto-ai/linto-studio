// Entry point of the mobile app served under /m/. It shares the API layer,
// the store modules and the i18n messages with the classic app, nothing else.

// First: points the native app at its saved instance before the API modules
// read their URLs (side effect, see the module).
import "@/mobile/services/native/applySavedInstance.js"
import Vue from "vue"
import Debug from "debug"

import Atoms from "@/components/atoms/index.js"
import App from "@/mobile/App.vue"
import router from "@/mobile/router.js"
import store from "@/mobile/store.js"
import i18n from "@/i18n"
import { addMobileMessages } from "@/mobile/services/i18n/addMobileMessages.js"
import { getEnv } from "@/tools/getEnv"
import { watchAuthInOtherTabs } from "@/tools/auth/watchAuthInOtherTabs.js"
import { registerServiceWorker } from "@/mobile/services/pwa/registerServiceWorker.js"
import { listenForInstallPrompt } from "@/mobile/services/pwa/installPrompt.js"
import { isOnline, subscribeToNetwork } from "@/api/device/network.js"
import { startUploadResumption } from "@/mobile/services/recording/resumeUploads.js"
import { clearMobileAppOptOut } from "@/mobile/services/preferences/clearMobileAppOptOut.js"
import { clearSsoReturn } from "@/mobile/services/session/markSsoReturn.js"
import { listenForBackButton } from "@/mobile/services/native/listenForBackButton.js"
import { listenForSsoReturn } from "@/mobile/services/native/listenForSsoReturn.js"
import { IS_NATIVE_APP } from "@/mobile/const/appTarget.js"

import "@/mobile/style/tokens.css"
import "@/mobile/style/base.css"
import "@/style/_utilities.scss"
import "@/mobile/style/buttons.css"
import "@/mobile/style/notification-banner.css"
import "@/mobile/style/fields.css"
import "@/mobile/style/chip.css"
import "@/mobile/style/count-badge.css"
import "@/mobile/style/popover-list-trigger-multiple.css"
import "@/mobile/style/api-unreachable.css"

// Global atoms (Button, PhIcon…) are what the shared live component expects.
Vue.use(Atoms)

Vue.config.productionTip = false
// The editor is a custom element registered on demand (loadEditor).
Vue.config.ignoredElements = [/^linto-/]
Vue.prototype.debug = Debug("VueMobile")
Debug.enable(getEnv("VUE_APP_DEBUG"))

addMobileMessages(i18n)

clearMobileAppOptOut()
clearSsoReturn()
listenForInstallPrompt()
registerServiceWorker()
store.commit("mobileNetwork/setOnline", isOnline())
subscribeToNetwork((online) => store.commit("mobileNetwork/setOnline", online))
listenForBackButton(router)
listenForSsoReturn(router)
stopLeftoverNativeRecording()
watchAuthInOtherTabs(() => store.getters["auth/current"])
// Uploads need the session (user, organizations): wait for the first guarded
// navigation.
router.onReady(() => startUploadResumption())

new Vue({
  router,
  store,
  i18n,
  render: (h) => h(App),
}).$mount("#app")

// Native app: a recording a previous page left running is stopped at once,
// with its notification (see nativeRecorderLeftover). The condition is a
// build constant: the web build drops the import.
function stopLeftoverNativeRecording() {
  const leftover = IS_NATIVE_APP
    ? import("@/api/device/nativeRecorderLeftover.js")
    : Promise.resolve(null)
  leftover.then((module) => module?.stopLeftoverRecording())
}
