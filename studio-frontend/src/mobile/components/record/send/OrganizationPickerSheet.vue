<template>
  <BottomSheet
    :value="value"
    :label="$t('mobile.send.where_title')"
    @input="$emit('input', $event)">
    <!-- Only the organizations scroll: what the choice means stays in
         view, and the list is named by its heading up here. -->
    <template #header>
      <div class="m-send-org__header">
        <Button
          variant="transparent"
          icon="caret-left"
          :aria-label="$t('mobile.common.back')"
          @click="$emit('input', false)" />
        <h2 class="m-send-org__title">{{ $t("mobile.send.where_title") }}</h2>
      </div>
      <NotificationBanner variant="warning" icon="warning" align="start">
        {{ $t("mobile.send.visibility_warning") }}
      </NotificationBanner>
      <h3 :id="`${formId}-legend`" class="m-send-org__legend">
        {{ $t("mobile.send.my_organizations") }}
      </h3>
    </template>
    <form :id="formId" @submit.prevent="choose">
      <fieldset class="m-send-org__list" :aria-labelledby="`${formId}-legend`">
        <label
          v-for="organization in organizations"
          :key="organization.id"
          class="m-send-org__option">
          <input
            v-model="selectedId"
            type="radio"
            name="send-organization"
            :value="organization.id" />
          <span class="m-send-org__text">
            <span class="m-send-org__name">{{ organization.name }}</span>
            <span class="m-muted m-send-org__details">
              {{ describe(organization) }}
            </span>
          </span>
          <PhIcon
            :name="organization.personal ? 'user' : 'buildings'"
            size="md"
            class="m-muted" />
        </label>
      </fieldset>
    </form>
    <!-- Outside the scrolling list, tied to its form: Enter on a radio
         still chooses. -->
    <template #footer>
      <Button
        type="submit"
        :form="formId"
        variant="primary"
        size="lg"
        block
        :disabled="!selected"
        :label="
          selected ? $t('mobile.send.choose', { name: selected.name }) : ''
        " />
    </template>
  </BottomSheet>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import { formatDurationShort } from "@/mobile/tools/formatDurationShort.js"

// "Where to send this audio?": one organization among those the user can
// send to (listSendOrganizations), with its members and the transcription
// minutes it has left when known. Emits "choose" with the organization id.
export default {
  name: "OrganizationPickerSheet",
  components: { PhIcon, NotificationBanner, BottomSheet },
  props: {
    value: { type: Boolean, default: false },
    organizations: { type: Array, required: true },
    // Minutes left per organization id; missing when unknown.
    minutesByOrganization: { type: Object, default: () => ({}) },
    currentId: { type: String, default: null },
  },
  data() {
    return { selectedId: this.currentId }
  },
  computed: {
    // Two pickers may be on the page: each form its own id.
    formId() {
      return `organization-picker-${this._uid}`
    },
    selected() {
      return (
        this.organizations.find(
          (organization) => organization.id === this.selectedId,
        ) ?? null
      )
    },
  },
  watch: {
    // Each opening starts from the organization chosen so far.
    value(open) {
      if (open) this.selectedId = this.currentId
    },
  },
  methods: {
    choose() {
      if (!this.selected) return
      this.$emit("choose", this.selected.id)
      this.$emit("input", false)
    },
    describe({ id, personal, memberCount }) {
      const audience = personal
        ? this.$t("mobile.send.only_you")
        : this.$tc("mobile.send.members", memberCount, { count: memberCount })
      const minutes = this.minutesByOrganization[id]
      return minutes == null
        ? audience
        : this.$t("mobile.send.audience_with_minutes", {
            audience,
            minutes: formatDurationShort(minutes * 60_000),
          })
    },
  },
}
</script>

<style scoped>
.m-send-org__header {
  display: flex;
  align-items: center;
  gap: var(--m-space-1);
}

.m-send-org__title {
  margin: 0;
  font-size: var(--m-font-size-lg);
}

.m-send-org__list {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-2);
  margin: 0;
  padding: 0;
  border: none;
}

.m-send-org__legend {
  margin: 0;
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

.m-send-org__option {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
  min-height: var(--m-tap);
  padding: var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius);
  background: var(--m-surface);
  cursor: pointer;
}

.m-send-org__option:has(input:checked) {
  border-color: var(--m-primary);
  background: var(--m-primary-soft);
}

.m-send-org__option input {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--m-primary);
}

.m-send-org__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.m-send-org__name {
  font-weight: 600;
}

.m-send-org__details {
  font-size: var(--m-font-size-sm);
}
</style>
