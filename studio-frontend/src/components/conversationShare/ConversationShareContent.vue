<template>
  <div class="share-content">
    <div v-if="loading" class="share-content__loading">
      <Loading />
      <p>{{ $t("share_menu.loading_users") }}</p>
    </div>

    <div
      v-else-if="conversationsInError.length > 0"
      class="share-content__error">
      <NotificationBanner variant="error" align="start" icon="lock-simple">
        {{ errorMessage }}
      </NotificationBanner>
      <template v-if="normalizedConversations.length > 1">
        <ul class="share-content__error-list">
          <li
            v-for="conv in conversationsInError"
            :key="conv._id"
            :title="conv.name">
            {{ conv.name }}
          </li>
        </ul>
        <Button
          v-if="hasShareableConversations"
          class="share-content__unselect"
          variant="secondary"
          size="sm"
          icon="minus-circle"
          :label="$t('share_menu.unselect_unshareable')"
          @click="$emit('unselect', conversationsInErrorIds)" />
      </template>
    </div>

    <div
      v-else-if="normalizedConversations.length === 0"
      class="share-content__empty">
      <h3>{{ $t("share_menu.no_conversation_selected_title") }}</h3>
      <p>{{ $t("share_menu.no_conversation_selected_content") }}</p>
    </div>

    <template v-else>
      <FormInput
        :field="searchField"
        :value="searchValue"
        inputFullWidth
        @input="searchValue = $event">
        <template #content-after-input>
          <Button
            v-if="searchValue.length > 0"
            variant="transparent"
            icon="x"
            :title="$t('share_menu.clear_search')"
            :aria-label="$t('share_menu.clear_search')"
            @click="searchValue = ''" />
        </template>
      </FormInput>

      <ShareSearchResults
        v-if="searchValue.trim().length > 0"
        :searchValue="searchValue"
        :organizationUsers="orgUsers"
        :sharedUsers="sharedUsers"
        :ownerId="ownerId"
        :defaultRight="defaultRight"
        :usersLoading="usersLoading"
        :inviteEnabled="enableInvitation"
        @update:userRight="onUserRightUpdate"
        @invite="onInviteByEmail" />

      <template v-else>
        <ShareOwnerSection v-if="ownerId" :ownerId="ownerId" :owner="owner" />

        <ShareOrgSection
          :defaultRight="defaultRight"
          :members="orgMembers"
          :exceptions="orgExceptions"
          :admins="orgAdmins"
          :usersLoading="usersLoading"
          @update:defaultRight="onDefaultRightUpdate"
          @update:userRight="onUserRightUpdate"
          @reset="onResetToDefault" />

        <ShareExternalSection
          :members="externalMembers"
          :usersLoading="usersLoading"
          @update:userRight="onUserRightUpdate"
          @remove="onExternalRemove" />
      </template>
    </template>
  </div>
</template>

<script>
import { mapGetters } from "vuex"

import {
  apiGetUsersFromMultipleConversation,
  apiUpdateConversationMembersRight,
} from "@/api/studio-api/conversation.js"
import { apiUpdateMultipleUsersInMultipleConversations } from "@/api/studio-api/user.js"

import { bus } from "@/main.js"
import { getEnv } from "@/tools/getEnv"
import { getUserRightFromConversation } from "@/tools/rights/getUserRightFromConversation.js"
import { indexConversationRightByUsers } from "@/tools/rights/indexConversationRightByUsers.js"
import { computeCommonOwnerId } from "@/tools/computeCommonOwnerId.js"

import { convRoleMixin } from "@/mixins/convRole.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { ensureOrganizationStore } from "@/store/org/ensureOrganizationStore.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { computeMediaListStoreType } from "@/tools/store/computeMediaListStoreType.js"
import { ORGANIZATION_ROLES } from "@/const/organizationRoles.js"

import Loading from "@/components/atoms/Loading.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import FormInput from "@/components/molecules/FormInput.vue"
import ShareOwnerSection from "./ShareOwnerSection.vue"
import ShareOrgSection from "./ShareOrgSection.vue"
import ShareExternalSection from "./ShareExternalSection.vue"
import ShareSearchResults from "./ShareSearchResults.vue"

const MULTIPLE_VALUE = -1
const NO_RIGHT = 0
const READ_RIGHT = 1

export default {
  name: "ConversationShareContent",
  components: {
    Loading,
    NotificationBanner,
    FormInput,
    ShareOwnerSection,
    ShareOrgSection,
    ShareExternalSection,
    ShareSearchResults,
  },
  mixins: [convRoleMixin, organizationStoreMixin],
  props: {
    selectedConversations: { type: [Array, Map], required: true },
  },
  data() {
    return {
      loading: false,
      conversationsInError: [],
      userRights: { organization_members: [], external_members: [] },
      usersLoading: {},
      searchValue: "",
    }
  },
  computed: {
    ...mapGetters("user", { userId: "getUserId" }),
    ...mapGetters("organizations", ["activeOrganizationId"]),
    // Organizations of the selected conversations; one without it belongs
    // to the list shown, the active organization's
    conversationsOrganizationIds() {
      return new Set(
        this.normalizedConversations.map(
          (conversation) =>
            conversation.organization?.organizationId ??
            this.activeOrganizationId,
        ),
      )
    },
    // Favorites and shared lists mix organizations: such a selection is
    // shared by nobody, as for a member without the share right
    spansSeveralOrganizations() {
      return this.conversationsOrganizationIds.size > 1
    },
    // The organization the conversations are shared in: its members, and
    // the one an invitation joins
    conversationOrganizationId() {
      if (this.spansSeveralOrganizations) return null
      return [...this.conversationsOrganizationIds][0] ?? null
    },
    organizationId() {
      return this.conversationOrganizationId
    },
    // Module of the media list the conversations are picked from
    storeScope() {
      return computeMediaListStoreType(
        this.activeOrganizationId,
        this.$store.getters["organizations/getCurrentMediaList"],
      )
    },
    ...mapOrgGetters({ orgUsers: { name: "members/users", fallback: [] } }),
    orgUserRoleById() {
      return new Map(this.orgUsers.map((u) => [u._id, u.role]))
    },
    normalizedConversations() {
      if (Array.isArray(this.selectedConversations)) {
        return this.selectedConversations.filter(Boolean)
      }
      return Array.from(this.selectedConversations.values()).filter(Boolean)
    },
    conversationsInErrorIds() {
      return this.conversationsInError.map((c) => c._id)
    },
    hasShareableConversations() {
      return (
        this.conversationsInError.length < this.normalizedConversations.length
      )
    },
    errorMessage() {
      if (this.spansSeveralOrganizations) {
        return this.$t("share_menu.cannot_share_several_organizations")
      }
      if (this.normalizedConversations.length === 1) {
        return this.$t("share_menu.cannot_share_single")
      }
      if (!this.hasShareableConversations) {
        return this.$t("share_menu.cannot_share_all")
      }
      const count = this.conversationsInError.length
      return this.$tc("share_menu.cannot_share_some", count, { count })
    },
    enableInvitation() {
      return getEnv("VUE_APP_DISABLE_USER_INVITATION") !== "true"
    },
    defaultRight() {
      const values = this.normalizedConversations.map(
        (c) => c?.organization?.membersRight ?? NO_RIGHT,
      )
      if (values.length === 0) return NO_RIGHT
      const first = values[0]
      return values.every((v) => v === first) ? first : MULTIPLE_VALUE
    },
    ownerId() {
      return computeCommonOwnerId(this.normalizedConversations)
    },
    owner() {
      return this.sharedUsers.find((u) => u._id === this.ownerId) ?? null
    },
    orgMembersWithRole() {
      return this.orgMembersWithoutOwner.map((u) => ({
        ...u,
        role: this.orgUserRoleById.get(u._id) ?? null,
      }))
    },
    orgAdmins() {
      return this.orgMembersWithRole.filter(
        (u) => u.role >= ORGANIZATION_ROLES.MAINTAINER,
      )
    },
    orgMembers() {
      return this.orgMembersWithRole.filter(
        (u) => u.role == null || u.role < ORGANIZATION_ROLES.MAINTAINER,
      )
    },
    orgExceptions() {
      return this.orgMembers.filter((u) => u.right !== this.defaultRight)
    },
    orgMembersWithoutOwner() {
      return this.userRights.organization_members.filter(
        (u) => u._id !== this.ownerId,
      )
    },
    externalMembers() {
      return this.userRights.external_members.filter(
        (u) => u._id !== this.ownerId,
      )
    },
    searchField() {
      return {
        type: "search",
        placeholder: this.$t("share_menu.search_placeholder"),
        label: this.$t("share_menu.search_label"),
      }
    },
    sharedUsers() {
      return [
        ...this.userRights.organization_members,
        ...this.userRights.external_members,
      ]
    },
  },
  watch: {
    selectedConversations: {
      immediate: true,
      handler() {
        this.refresh()
      },
    },
  },
  methods: {
    async refresh() {
      this.loading = true
      try {
        this.verifyConversationsList()
        if (
          this.normalizedConversations.length > 0 &&
          this.conversationsInError.length === 0
        ) {
          await this.ensureConversationOrganizationStore()
          await this.loadUsersRights()
        }
      } catch (error) {
        console.error("Share users load failed", error)
      } finally {
        this.loading = false
      }
    },
    // Its members (their roles) come with its store, not loaded yet for
    // another organization than the active one. None to load for an
    // organization the user is not in.
    async ensureConversationOrganizationStore() {
      const isMember = this.$store.getters["organizations/isInOrganization"](
        this.conversationOrganizationId,
      )
      if (!isMember) return
      await ensureOrganizationStore(
        this.$store,
        this.conversationOrganizationId,
      )
    },
    verifyConversationsList() {
      if (this.spansSeveralOrganizations) {
        this.conversationsInError = [...this.normalizedConversations]
        return
      }
      this.conversationsInError = this.normalizedConversations.filter(
        (c) => !this.conversationCanBeShared(c),
      )
    },
    // A maintainer of the conversation's own organization shares it whatever
    // its rights: favorites and shared lists mix organizations
    conversationCanBeShared(conversation) {
      const role = this.$store.getters["organizations/getRoleInOrganization"](
        conversation.organization?.organizationId ?? this.activeOrganizationId,
      )
      return (
        this.hasShareRight(this.selfRight(conversation)) ||
        role >= ORGANIZATION_ROLES.MAINTAINER
      )
    },
    selfRight(conversation) {
      const getSelfMediaRight =
        this.$store.getters[`${this.storeScope}/getSelfMediaRight`]
      if (getSelfMediaRight) return getSelfMediaRight(conversation._id)
      return getUserRightFromConversation(conversation, this.userId)
    },
    async loadUsersRights() {
      const convIds = this.normalizedConversations.map((c) => c._id)
      const list = await apiGetUsersFromMultipleConversation(convIds)
      const indexed = indexConversationRightByUsers(list)
      this.userRights = {
        organization_members: Array.from(indexed.organization_members.values()),
        external_members: Array.from(indexed.external_members.values()),
      }
    },
    async onDefaultRightUpdate(newRight) {
      this.loading = true
      try {
        const ids = this.normalizedConversations.map((c) => c._id)
        const results = await Promise.all(
          ids.map((id) => apiUpdateConversationMembersRight(id, newRight)),
        )
        const failed = results.some((r) => r?.status === "error")
        if (failed) {
          this.notify(
            "error",
            "conversation_overview.rights.orga_right_update_error",
          )
          return
        }
        this.normalizedConversations.forEach((c) => {
          if (c?.organization) c.organization.membersRight = newRight
        })
        await this.loadUsersRights()
        this.notify(
          "success",
          "conversation_overview.rights.orga_right_update_success",
        )
      } finally {
        this.loading = false
      }
    },
    async onUserRightUpdate({ user, right }) {
      if (right === MULTIPLE_VALUE) return
      await this.applyUserRight(user, right, "share_menu.user_right_updated")
    },
    async onResetToDefault(user) {
      await this.applyUserRight(
        user,
        this.defaultRight === MULTIPLE_VALUE ? NO_RIGHT : this.defaultRight,
        "share_menu.user_right_updated",
      )
    },
    async onExternalRemove(user) {
      await this.applyUserRight(user, NO_RIGHT, "share_menu.user_right_updated")
    },
    async onInviteByEmail(email) {
      const convIds = this.normalizedConversations.map((c) => c._id)
      const res = await apiUpdateMultipleUsersInMultipleConversations(
        convIds,
        [{ email, right: READ_RIGHT }],
        this.conversationOrganizationId,
        { message: this.$t("share_menu.user_has_been_invited") },
      )
      if (res?.status !== "error") {
        this.searchValue = ""
        await this.loadUsersRights()
      }
    },
    async applyUserRight(user, newRight, successKey) {
      if (this.usersLoading[user._id]) return
      this.$set(this.usersLoading, user._id, true)
      const convIds = this.normalizedConversations.map((c) => c._id)
      const res = await apiUpdateMultipleUsersInMultipleConversations(
        convIds,
        [{ id: user._id, right: newRight }],
        this.conversationOrganizationId,
        null,
      )
      if (res?.status === "success") {
        this.notify("success", successKey)
        await this.loadUsersRights()
      }
      this.$set(this.usersLoading, user._id, false)
    },
    notify(status, key) {
      bus.$emit("app_notif", {
        status,
        message: this.$i18n.t(key),
        redirect: false,
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.share-content {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 1rem;

  &__loading,
  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 2rem 1rem;
    text-align: center;
  }

  &__error {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__error-list {
    list-style: none;
    margin: 0;
    padding: 0.5rem 0.75rem;
    max-height: 10rem;
    overflow-y: auto;
    border: var(--border-block);
    border-radius: 4px;

    li {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__unselect {
    align-self: flex-start;
  }
}
</style>
