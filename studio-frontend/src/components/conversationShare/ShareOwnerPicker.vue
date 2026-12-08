<template>
  <PopoverList
    :items="items"
    :value="value"
    selection
    searchable
    full-width
    :overlay="false"
    :disabled="loading"
    :placeholder="placeholder"
    placeholderIcon="user"
    :aria-label="$t('share_menu.transfer.owner_placeholder')"
    @input="$emit('input', $event)">
    <template #item="{ item }">
      <UserInfoInline
        :user="item.user"
        :user-id="item.value"
        :role="item.user.role" />
    </template>
  </PopoverList>
</template>

<script>
import { computeUserFullName } from "@/tools/user/computeUserFullName.js"
import UserInfoInline from "@/components/molecules/UserInfoInline.vue"

// Picks the owner of a media among the members of its organization
export default {
  name: "ShareOwnerPicker",
  components: { UserInfoInline },
  props: {
    // Selected user id
    value: { type: String, default: null },
    members: { type: Array, required: true },
    loading: { type: Boolean, default: false },
  },
  computed: {
    items() {
      return this.members.map((user) => ({
        value: user._id,
        name: computeUserFullName(user) || user.email,
        user,
      }))
    },
    placeholder() {
      if (this.loading) return this.$t("common.loading")
      return this.$t("share_menu.transfer.owner_placeholder")
    },
  },
}
</script>
