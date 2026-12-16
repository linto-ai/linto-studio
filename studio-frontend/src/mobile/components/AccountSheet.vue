<template>
  <BottomSheet
    :value="value"
    :title="$t('mobile.account.title')"
    @input="$emit('input', $event)">
    <div class="m-account__identity">
      <span class="m-account__avatar" aria-hidden="true">{{ initials }}</span>
      <span class="m-account__who">
        <span class="m-account__name">{{ userName }}</span>
        <span class="m-muted">{{ email }}</span>
      </span>
    </div>

    <div class="m-account__group">
      <ListRow
        icon="buildings"
        :label="organizationName"
        :hint="roleLabel"
        @click="$emit('open-organizations')">
        <template #trailing>
          <span class="m-account__change">{{
            $t("mobile.organization.switch")
          }}</span>
        </template>
      </ListRow>
    </div>

    <div class="m-account__group">
      <label class="m-account__language">
        <PhIcon name="translate" size="md" />
        <span class="m-grow">{{ $t("mobile.account.language") }}</span>
        <select
          :value="$i18n.locale"
          @change="changeLanguage($event.target.value)">
          <option
            v-for="locale in $i18n.availableLocales"
            :key="locale"
            :value="locale">
            {{ $t(`lang.${locale.slice(0, 2)}`) }}
          </option>
        </select>
      </label>
      <ListRow
        v-if="canInstall"
        icon="device-mobile"
        :label="$t('mobile.account.install')"
        @click="$emit('install')" />
      <!-- The native app embeds only the mobile front: no classic app to
           switch to. -->
      <ListRow
        v-if="!isNativeApp"
        icon="desktop"
        :label="$t('mobile.account.full_version')"
        @click="optOut" />
      <ListRow
        icon="sign-out"
        :label="$t('mobile.account.logout')"
        :chevron="false"
        danger
        @click="logout" />
    </div>

    <!-- Account deletion lives in the classic app's settings: the row opens
         them in the browser (store policies ask for a way from the app). -->
    <div class="m-account__group">
      <ListRow
        icon="trash"
        :label="$t('mobile.account.delete_account')"
        :hint="$t('mobile.account.delete_account_hint')"
        :href="deleteAccountUrl"
        danger />
    </div>

    <p class="m-muted m-account__version">LinTO Studio {{ version }}</p>
  </BottomSheet>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import ListRow from "@/mobile/components/ListRow.vue"
import { setLanguage } from "@/mobile/services/preferences/setLanguage.js"
import { optOutOfMobileApp } from "@/mobile/services/preferences/optOutOfMobileApp.js"
import { IS_NATIVE_APP, MOBILE_BASE } from "@/mobile/const/appTarget.js"
import { loadSavedInstance } from "@/mobile/services/native/instanceStorage.js"

const DELETE_ACCOUNT_PATH = "/interface/explore?settings=account-information"

export default {
  name: "AccountSheet",
  components: { BottomSheet, ListRow, PhIcon },
  props: {
    value: { type: Boolean, default: false },
    userName: { type: String, required: true },
    email: { type: String, default: "" },
    initials: { type: String, default: "" },
    organizationName: { type: String, required: true },
    roleLabel: { type: String, default: "" },
    canInstall: { type: Boolean, default: false },
  },
  data() {
    return {
      isNativeApp: IS_NATIVE_APP,
      // The native app does not embed the classic app: it opens on the
      // instance's website.
      deleteAccountUrl: IS_NATIVE_APP
        ? `${loadSavedInstance().address}${DELETE_ACCOUNT_PATH}`
        : DELETE_ACCOUNT_PATH,
    }
  },
  computed: {
    version() {
      return __APP_VERSION__
    },
  },
  methods: {
    changeLanguage: setLanguage,
    optOut: optOutOfMobileApp,
    async logout() {
      // While the user is still known: their remembered workspace goes too
      await this.$store.dispatch("mobileWorkspace/forgetUser")
      await this.$store.dispatch("auth/logout")
      window.location.href = `${MOBILE_BASE}login`
    },
  },
}
</script>

<style scoped>
.m-account__identity {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
}

.m-account__avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--m-primary);
  color: var(--m-on-primary);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.m-account__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.m-account__name {
  font-weight: 600;
}

.m-account__group {
  border-radius: var(--m-radius);
  overflow: hidden;
  background: var(--m-surface-muted);
}

.m-account__change {
  color: var(--m-primary);
  font-weight: 600;
  font-size: var(--m-font-size-sm);
}

.m-account__language {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
  min-height: 52px;
  padding: var(--m-space-2) var(--m-space-4);
  border-bottom: 1px solid var(--m-divider);
}

.m-account__language select {
  font: inherit;
  min-height: var(--m-tap);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius-sm);
  background: var(--m-surface);
  padding: 0 var(--m-space-2);
}

.m-account__version {
  text-align: center;
}
</style>
