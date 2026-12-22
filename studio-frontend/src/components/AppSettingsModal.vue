<template>
  <Modal
    v-model="isModalOpen"
    :with-actions="false"
    :title="$t('app_settings_modal.title')"
    :size="computedSize"
    customModalClass="app-settings-modal">
    <div class="app-settings-verify-email" v-if="verifyEmailMessage">
      <p>{{ verifyEmailMessage }}</p>

      <Button size="sm" @click="sendVerificationEmail()">
        <ph-icon name="paper-plane-tilt" size="md" />
        <span class="label">{{
          $t("user_settings.send_verification_link")
        }}</span>
      </Button>
    </div>

    <div class="app-settings flex1">
      <aside>
        <div class="app-settings__menu flex1">
          <h4 class="section-caption">
            {{ $t("app_settings_modal.account_title") }}
          </h4>
          <!-- <div class="app-settings__user-info flex align-center gap-small">
          <div class="flex flex1 align-center gap-small">
            <UserAvatar :user="user" />
            <span class="user-account-selector__name">{{ userName }}</span>
          </div>
        </div> -->
          <ul>
            <li :class="{ active: selectedTab === 'account-information' }">
              <a href="#" @click="selectTab('account-information')">
                <ph-icon name="user" weight="bold"></ph-icon>
                <span>{{ $t("app_settings_modal.account_information") }}</span>
              </a>
            </li>
            <li :class="{ active: selectedTab === 'notifications' }">
              <a href="#" @click="selectTab('notifications')">
                <ph-icon name="bell" weight="bold"></ph-icon>
                <span>{{ $t("app_settings_modal.notifications") }}</span>
              </a>
            </li>
            <li
              v-if="speakerIdentificationEnabled"
              :class="{ active: selectedTab === 'speakerRecognition' }">
              <a href="#" @click="selectTab('speakerRecognition')">
                <ph-icon name="waveform" weight="bold"></ph-icon>
                <span>{{ $t("app_settings_modal.speaker_recognition") }}</span>
              </a>
            </li>
            <!-- <li :class="{ active: selectedTab === 'preferences' }">
              <a href="#" @click="selectTab('preferences')">
                <ph-icon name="wrench" weight="bold"></ph-icon>
                <span>{{ $t("app_settings_modal.preferences") }}</span>
              </a>
            </li> -->
          </ul>
          <template v-if="!isImpersonating">
            <h4 class="section-caption">{{ orgaName }}</h4>

            <ul>
              <li
                :class="{ active: selectedTab === 'organization-information' }">
                <a href="#" @click="selectTab('organization-information')">
                  <ph-icon name="info" weight="bold"></ph-icon>
                  <span>{{
                    $t("app_settings_modal.organization_information")
                  }}</span>
                </a>
              </li>
              <li :class="{ active: selectedTab === 'members' }">
                <a href="#" @click="selectTab('members')">
                  <ph-icon name="users" weight="bold"></ph-icon>
                  <span>{{
                    $t("app_settings_modal.organization_members")
                  }}</span>
                </a>
              </li>
              <is-cloud>
                <li
                  v-if="canSeeBilling"
                  :class="{ active: selectedTab === 'billing' }">
                  <a href="#" @click="selectTab('billing')">
                    <ph-icon name="credit-card" weight="bold"></ph-icon>
                    <span>{{ $t("app_settings_modal.billing") }}</span>
                  </a>
                </li>
              </is-cloud>
              <li :class="{ active: selectedTab === 'tags' }">
                <a href="#" @click="selectTab('tags')">
                  <ph-icon name="tag" weight="bold"></ph-icon>
                  <span>{{ $t("app_settings_modal.tags") }}</span>
                </a>
              </li>
              <li
                v-if="speakerIdentificationEnabled"
                :class="{ active: selectedTab === 'speakerIdentification' }">
                <a href="#" @click="selectTab('speakerIdentification')">
                  <ph-icon name="microphone" weight="bold"></ph-icon>
                  <span>{{
                    $t("app_settings_modal.speaker_identification")
                  }}</span>
                </a>
              </li>
              <li
                v-if="isAtLeastMaintainer"
                :class="{ active: selectedTab === 'hotwordDictionaries' }">
                <a href="#" @click="selectTab('hotwordDictionaries')">
                  <ph-icon name="book-open" weight="bold"></ph-icon>
                  <span>{{
                    $t("app_settings_modal.hotword_dictionaries")
                  }}</span>
                </a>
              </li>
              <li
                :class="{ active: selectedTab === 'sessionNotice' }"
                v-if="canManageSessionNotice">
                <a href="#" @click="selectTab('sessionNotice')">
                  <ph-icon name="shield-warning" weight="bold"></ph-icon>
                  <span>{{ $t("app_settings_modal.session_notice") }}</span>
                </a>
              </li>
              <li
                :class="{ active: selectedTab === 'apiTokens' }"
                v-if="isAdmin">
                <a href="#" @click="selectTab('apiTokens')">
                  <ph-icon name="key" weight="bold"></ph-icon>
                  <span>{{ $t("app_settings_modal.api_tokens") }}</span>
                </a>
              </li>
              <li :class="{ active: selectedTab === 'sso' }" v-if="isAdmin">
                <a href="#" @click="selectTab('sso')">
                  <ph-icon name="shield-check" weight="bold"></ph-icon>
                  <span>{{ $t("app_settings_modal.sso") }}</span>
                </a>
              </li>
            </ul>
          </template>
        </div>
        <div>
          <Button
            :label="$t('app_settings_modal.logout')"
            @click="logout"
            icon="sign-out"
            variant="secondary"
            intent="destructive"
            size="sm"></Button>
        </div>
      </aside>

      <div
        v-if="selectedTab === 'account-information'"
        class="app-settings__section">
        <SettingsPage v-if="isAuthenticated">
          <UserSettingsAvatar :userInfo="user" />
          <UserSettingsPersonal :userInfo="user" />
          <UserSettingsVisibility :userInfo="user" />
          <UserSettingsPassword :userInfo="user" />
          <UserSettingsDeleteAccount />
        </SettingsPage>
      </div>
      <div v-if="selectedTab === 'notifications'" class="app-settings__section">
        <SettingsPage v-if="isAuthenticated">
          <UserSettingsNotifications :userInfo="user" />
        </SettingsPage>
      </div>
      <div
        v-if="selectedTab === 'speakerRecognition'"
        class="app-settings__section">
        <UserSettingsVoiceOptIn v-if="isAuthenticated" />
      </div>
      <div v-if="selectedTab === 'preferences'" class="app-settings__section">
        <UserSettingsPreferences />
      </div>

      <!-- The organization's detail may still be loading (an organization
           whose module was just registered) -->
      <template v-if="!isImpersonating && organization">
        <div v-if="selectedTab === 'tags'" class="app-settings__section">
          <TagManagement :organizationId="organizationId" />
        </div>
        <div
          v-if="selectedTab === 'organization-information'"
          class="app-settings__section">
          <SettingsPage>
            <UpdateOrganizationForm :organization="organization" />
            <UpdateOrganizationMediaRetention
              v-if="isAdmin"
              :organization="organization" />
            <!-- <DevSubscribeButtons :organization="organization" /> -->
            <UpdateOrganizationDeletion
              v-if="isAdmin"
              :organization="organization" />
          </SettingsPage>
        </div>
        <div v-if="selectedTab === 'members'" class="app-settings__section">
          <SettingsPage>
            <UpdateOrganizationUsers
              :organization="organization"
              :userInfo="user" />
          </SettingsPage>
        </div>
        <div
          v-if="selectedTab === 'speakerIdentification'"
          class="app-settings__section">
          <SpeakerIdentificationSettings
            :organizationId="organizationId"
            @quit="leaveSpeakerIdentification" />
        </div>
        <div
          v-if="selectedTab === 'hotwordDictionaries' && isAtLeastMaintainer"
          class="app-settings__section">
          <HotwordDictionarySettings
            :key="organizationId"
            :organizationId="organizationId" />
        </div>
        <div
          v-if="selectedTab === 'sso' && isAdmin"
          class="app-settings__section flex col">
          <HasEntitlement
            capability="sso.custom"
            :organizationId="organizationId"
            lockedPlaceholder>
            <UpdateOrganizationSso :organization="organization" />
          </HasEntitlement>
        </div>
        <div
          v-if="selectedTab === 'sessionNotice' && canManageSessionNotice"
          class="app-settings__section">
          <SettingsPage>
            <UpdateOrganizationSessionNotice :organization="organization" />
          </SettingsPage>
        </div>
      </template>
      <!-- Outside the impersonation block: the tab can be requested from the
           usage footer or a ?settings=billing link by someone who cannot see
           it, who gets an explanation instead of an empty pane. -->
      <is-cloud>
        <div v-if="selectedTab === 'billing'" class="app-settings__section">
          <template v-if="canSeeBilling">
            <OrganizationSettingsBilling
              v-if="organization"
              :organization="organization" />
          </template>
          <p v-else class="app-settings__notice">
            {{ $t("billing.settings.admin_only") }}
          </p>
        </div>
      </is-cloud>
      <div v-if="selectedTab === 'apiTokens'" class="app-settings__section">
        <SettingsPage v-if="isAdmin">
          <ApiTokenSettings :organizationId="organizationId" />
        </SettingsPage>
      </div>
    </div>
  </Modal>
</template>

<script>
import { mapGetters } from "vuex"
import { apiSendVerificationLink } from "@/api/studio-api/user.js"
import { orgaRoleMixin } from "@/mixins/orgaRole.js"
import { platformRoleMixin } from "@/mixins/platformRole.js"
import { organizationPermissionsMixin } from "@/mixins/organizationPermissions.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"

import UserSettingsPersonal from "@/components/UserSettingsPersonal.vue"
import UserSettingsPassword from "@/components/UserSettingsPassword.vue"
import UserSettingsNotifications from "@/components/UserSettingsNotifications.vue"
import UserSettingsVisibility from "@/components/UserSettingsVisibility.vue"
import UserSettingsDeleteAccount from "@/components/UserSettingsDeleteAccount.vue"
import UserSettingsAvatar from "@/components/UserSettingsAvatar.vue"
import UserSettingsPreferences from "@/components/UserSettingsPreferences.vue"
import TagManagement from "@/components/TagManagement.vue"
import UpdateOrganizationForm from "@/components/UpdateOrganizationForm.vue"
import UpdateOrganizationMediaRetention from "@/components/UpdateOrganizationMediaRetention.vue"
import DevSubscribeButtons from "@/components-cloud/DevSubscribeButtons.vue"
import UpdateOrganizationUsers from "@/components/UpdateOrganizationUsers.vue"
import UpdateOrganizationDeletion from "@/components/UpdateOrganizationDeletion.vue"
import UpdateOrganizationSso from "@/components/UpdateOrganizationSso.vue"
import UpdateOrganizationSessionNotice from "@/components/UpdateOrganizationSessionNotice.vue"
import HasEntitlement from "@/components-cloud/HasEntitlement.vue"
import Modal from "@/components/molecules/Modal.vue"
import SettingsPage from "@/components/molecules/SettingsPage.vue"
import ApiTokenSettings from "@/components/ApiTokenSettings.vue"
import SpeakerIdentificationSettings from "@/components/SpeakerIdentificationSettings.vue"
import HotwordDictionarySettings from "@/components/HotwordDictionarySettings.vue"
import UserSettingsVoiceOptIn from "@/components/UserSettingsVoiceOptIn.vue"
import OrganizationSettingsBilling from "@/components-cloud/OrganizationSettingsBilling.vue"

export default {
  name: "AppSettingsModal",
  mixins: [
    orgaRoleMixin,
    platformRoleMixin,
    organizationPermissionsMixin,
    organizationStoreMixin,
  ],
  components: {
    UserSettingsPersonal,
    UserSettingsPassword,
    UserSettingsNotifications,
    UserSettingsVisibility,
    UserSettingsDeleteAccount,
    UserSettingsAvatar,
    UserSettingsPreferences,
    TagManagement,
    UpdateOrganizationForm,
    UpdateOrganizationMediaRetention,
    SettingsPage,
    DevSubscribeButtons,
    UpdateOrganizationUsers,
    UpdateOrganizationDeletion,
    UpdateOrganizationSso,
    UpdateOrganizationSessionNotice,
    HasEntitlement,
    Modal,
    ApiTokenSettings,
    SpeakerIdentificationSettings,
    HotwordDictionarySettings,
    UserSettingsVoiceOptIn,
    OrganizationSettingsBilling,
  },
  data() {
    return {
      selectedTab: "account-information",
      previousTab: "account-information",
    }
  },
  computed: {
    verifyEmailMessage() {
      if (this.user.pendingEmail) {
        return this.$t("app_settings_modal.pending_email", {
          email: this.user.pendingEmail,
        })
      }
      if (this.user.emailIsVerified === false) {
        return this.$t("app_settings_modal.email_not_verified")
      }
      return null
    },
    ...mapGetters({
      user: "user/getUserInfos",
      isAuthenticated: "user/isAuthenticated",
    }),
    // Outside the router view and opened from org-less pages too: the
    // settings are always the active organization's. The router ensures
    // its module on every route.
    organizationId() {
      return this.$store.getters["organizations/activeOrganizationId"]
    },
    ...mapOrgGetters({
      organization: { name: "organization", fallback: null },
      orgaName: { name: "displayName", fallback: "" },
    }),
    ...mapGetters("system", ["isMobile"]),
    // The router stops impersonating on leaving the impersonated
    // organization (another organization, the backoffice)
    ...mapGetters("organizations", ["isImpersonating"]),
    ...mapGetters("apiStatus", ["hasSession", "hasSpeakerIdentification"]),
    // Billing is the org's Stripe account: its admins only, and not while
    // impersonating (the whole org block is hidden then).
    canSeeBilling() {
      return this.isAdmin && !this.isImpersonating
    },
    // Same rule as the API: a maintainer or an admin of an organization with
    // the session permission. Not gated by the SaaS plan: a compliance text,
    // not a feature.
    canManageSessionNotice() {
      return (
        (this.isAdmin || this.isMaintainer) &&
        this.hasSession &&
        this.hasSessionPermission(this.organizationPermissions)
      )
    },
    speakerIdentificationEnabled() {
      return this.hasSpeakerIdentification
    },
    isModalOpen: {
      get() {
        return this.$store.state.settings.isModalOpen
      },
      set(value) {
        this.$store.dispatch("settings/setModalOpen", value)
      },
    },
    requestedTab() {
      return this.$store.state.settings.requestedTab
    },
    userName() {
      return this.user.firstname + " " + this.user.lastname
    },
    computedSize() {
      if (this.isMobile) {
        return "screen"
      }
      return "xl"
    },
  },
  watch: {
    // Reacts whether the modal was closed or already open, so a shortcut
    // like the billing one still lands on the right tab either way.
    // Immediate: on a full page load (e.g. back from Stripe with
    // ?settings=billing) the router requests the tab before this component
    // is created.
    requestedTab: {
      handler(tab) {
        if (!tab) return
        this.selectTab(tab)
        // Consume it so a later plain "open settings" doesn't land here again.
        this.$store.dispatch("settings/setRequestedTab", null)
      },
      immediate: true,
    },
  },
  methods: {
    selectTab(tab) {
      if (tab !== this.selectedTab) {
        this.previousTab = this.selectedTab
      }
      this.selectedTab = tab
    },
    leaveSpeakerIdentification() {
      // Return to where the user came from, falling back to a neutral tab.
      const fallback =
        this.previousTab && this.previousTab !== "speakerIdentification"
          ? this.previousTab
          : "organization-information"
      this.selectTab(fallback)
    },
    closeModal() {
      this.$store.dispatch("settings/setModalOpen", false)
    },
    async logout() {
      await this.$store.dispatch("user/logout")
      this.closeModal()
      document.location.reload()
    },
    sendVerificationEmail() {
      return apiSendVerificationLink({
        message: this.$t("user_settings.verification_link_sent"),
        timeout: 3000,
        redirect: false,
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.app-settings {
  display: flex;

  &-verify-email {
    background-color: var(--background-primary);
    border-radius: 4px;
    padding: 0.5em;
    margin-bottom: 0.5em;
    border: 1px solid var(--danger-color);
    color: var(--danger-color);
    font-size: 14px;
    font-weight: bold;

    & > p {
      margin: 0;
    }
  }

  aside {
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex-basis: 200px;
    border-radius: 10px;
    //height: 100%;

    // Typographic identity comes from .section-caption — only layout here.
    h4 {
      margin-bottom: 0.25rem;
    }

    ul + h4 {
      margin-top: 1rem;
    }

    ul {
      list-style: none;
      padding: 0;
      margin: 0;

      li {
        padding: 0;
        margin: 0;
        border-radius: 4px;
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
        border: 1px solid transparent;
        // Drawn over the border of the section, which the open tab covers
        position: relative;

        &.active {
          background-color: var(--background-primary);
          border-color: var(--neutral-20);
          border-right-color: transparent;
          a {
            color: var(--primary-color);
            font-weight: bold;
          }
        }

        a {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px;
        }
      }
    }
  }

  // Scrolls when the tabs are higher than the modal. Reaches over the left
  // border of the section, for the open tab to cover it
  &__menu {
    overflow-x: hidden;
    overflow-y: auto;
    margin-right: -1px;
    scrollbar-width: thin;
  }

  &__notice {
    margin: 0;
    color: var(--text-secondary);
  }

  &__section {
    flex: 1;
    border: 1px solid var(--neutral-20);
    background-color: var(--background-primary);
    border-radius: 4px;
    box-sizing: border-box;
    padding: 1em;
    //display: none;
    // Takes the height of the modal, the same for every tab
    overflow-y: auto;

    // &.active {
    //   display: block;
    // }

    h3 {
      margin: 0;
      padding: 0;
      font-size: 1.2em;
      font-weight: bold;
      color: var(--primary-color);
    }

    hr {
      margin: 1em 0;
      border: 0;
      border-top: 1px solid var(--primary-color);
    }

    &__table {
      border-collapse: collapse;
      border-spacing: 0;
      border: 1px solid #ccc;
      border-radius: 10px;

      width: 100%;

      tr {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      th {
        text-align: left;
        padding: 10px;
      }

      td {
        text-align: right;
        padding: 10px;
      }
    }
  }

  &__user-info {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0.5em;

    & > div {
      background-color: var(--background-primary);
      flex: 1;
      padding: 0.5em;
      border-radius: 4px;
      border: 1px solid var(--neutral-60);
    }
  }
}

@media (max-width: 1100px) {
  // One above the other: the modal scrolls as a whole
  .app-settings {
    flex-direction: column;
    flex-shrink: 0;
    gap: 1rem;

    &__menu {
      overflow: visible;
      margin-right: 0;
    }

    aside {
      flex-direction: column;
      gap: 1rem;
      height: auto;
      flex-basis: auto;
      padding: 0.5rem;

      h4 {
        font-size: 12px;
        margin-bottom: 0.5rem;
        margin-top: 0;

        &:first-child {
          margin-top: 0;
        }
      }

      ul {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
        gap: 0.5rem;
        width: 100%;
        margin-bottom: 1rem;

        li {
          border-radius: 8px;
          border: 1px solid var(--neutral-60);
          background-color: var(--background-primary);
          transition: all 0.2s ease;

          &.active {
            background-color: var(--primary-soft);
            border-color: var(--primary-color);
            transform: translateY(-1px);
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

            a {
              color: var(--primary-color);
              font-weight: 600;
            }
          }

          a {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 0.5rem;
            padding: 0.75rem 0.5rem;
            text-align: center;
            font-size: 12px;
            line-height: 1.2;

            ph-icon {
              font-size: 18px;
            }

            span {
              word-wrap: break-word;
              hyphens: auto;
            }
          }

          &:hover {
            transform: translateY(-1px);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
          }
        }
      }

      // Logout button repositioning for mobile
      > div:last-child {
        margin-top: auto;
        padding-top: 1rem;
        border-top: 1px solid var(--neutral-60);
      }
    }

    &__section {
      border-radius: 8px;
      border-top-left-radius: 8px;
      padding: 1rem;
      height: auto;
      overflow: visible;
    }

    &__user-info {
      display: none;
    }
  }
}

@media (max-width: 768px) {
  .app-settings {
    aside {
      ul {
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));

        li {
          a {
            padding: 0.5rem 0.25rem;
            font-size: 11px;

            ph-icon {
              font-size: 16px;
            }
          }
        }
      }
    }

    &__section {
      padding: 0.75rem;
    }
  }
}

@media (max-width: 480px) {
  .app-settings {
    aside {
      ul {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  }
}
</style>

<style lang="scss">
// The settings keep one height whatever the tab, given to the open tab
.app-settings-modal.xl {
  height: min(60rem, calc(100% - 4rem));
}
</style>
