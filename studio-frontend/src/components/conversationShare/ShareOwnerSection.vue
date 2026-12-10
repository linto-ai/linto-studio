<template>
  <section class="share-owner">
    <ShareSectionHeader icon="crown" :title="$t('share_menu.owner_label')">
      <template v-if="canTransfer" #actions>
        <Button
          variant="secondary"
          size="sm"
          icon="user-switch"
          :title="$t('share_menu.transfer.change_owner')"
          :aria-label="$t('share_menu.transfer.change_owner')"
          @click="$emit('change-owner')" />
        <Button
          variant="secondary"
          size="sm"
          icon="buildings"
          :title="$t('share_menu.transfer.move')"
          :aria-label="$t('share_menu.transfer.move')"
          @click="$emit('move')" />
      </template>
    </ShareSectionHeader>

    <div v-if="ownerId" class="share-owner__row">
      <UserInfoInline :user="owner" :user-id="ownerId" :role="owner?.role" />
      <RightSelect :value="FULL_RIGHTS" readonly />
    </div>
    <p v-else class="share-owner__several">
      {{ $t("share_menu.transfer.several_owners") }}
    </p>
  </section>
</template>

<script>
import RIGHTS from "@/const/userRights.js"

import UserInfoInline from "@/components/molecules/UserInfoInline.vue"
import ShareSectionHeader from "./ShareSectionHeader.vue"
import RightSelect from "./RightSelect.vue"

const FULL_RIGHTS =
  RIGHTS.READ + RIGHTS.COMMENT + RIGHTS.WRITE + RIGHTS.DELETE + RIGHTS.SHARE

export default {
  name: "ShareOwnerSection",
  components: { UserInfoInline, ShareSectionHeader, RightSelect },
  props: {
    // null: the selected media have different owners
    ownerId: { type: String, default: null },
    // Optional: UserInfoInline fetches the user itself when missing.
    owner: { type: Object, default: null },
    canTransfer: { type: Boolean, default: false },
  },
  data() {
    return { FULL_RIGHTS }
  },
}
</script>

<style lang="scss" scoped>
.share-owner {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;

  border-radius: 4px;
  padding: 0.75rem;
  border: var(--border-block);
  box-shadow: var(--shadow-1);
  background-color: var(--background-primary);

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__several {
    margin: 0;
    color: var(--text-secondary);
  }
}
</style>
