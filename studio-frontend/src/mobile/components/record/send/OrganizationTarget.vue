<template>
  <div class="m-target">
    <div class="m-target__main">
      <span class="m-target__icon" aria-hidden="true">
        <PhIcon :name="personal ? 'user' : 'buildings'" size="md" />
      </span>
      <span class="m-target__text">
        <span v-if="caption" class="m-target__caption">{{ caption }}</span>
        <span class="m-target__name">{{ name }}</span>
        <span v-if="showAudience" class="m-muted m-target__audience">
          {{ audience }}
        </span>
      </span>
      <Button
        v-if="changeable"
        variant="text"
        size="sm"
        :label="$t('mobile.send.change')"
        :aria-label="$t('mobile.send.change_organization', { name })"
        @click="$emit('change')" />
    </div>
    <slot />
  </div>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"

// The organization a recording goes to, with "Change" (event "change")
// when the user has another one to choose. Extra details (the access
// given to members) go in the default slot, under it.
export default {
  name: "OrganizationTarget",
  components: { PhIcon },
  props: {
    name: { type: String, required: true },
    personal: { type: Boolean, default: false },
    memberCount: { type: Number, default: 0 },
    // Small text above the name; none by default.
    caption: { type: String, default: "" },
    showAudience: { type: Boolean, default: true },
    changeable: { type: Boolean, default: true },
  },
  computed: {
    audience() {
      return this.personal
        ? this.$t("mobile.send.only_you")
        : this.$tc("mobile.send.organization_members", this.memberCount, {
            count: this.memberCount,
          })
    },
  },
}
</script>

<style scoped>
.m-target {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--m-primary);
  border-radius: var(--m-radius);
  background: var(--m-primary-soft);
}

.m-target__main {
  display: flex;
  align-items: center;
  gap: var(--m-space-3);
  padding: var(--m-space-3);
}

.m-target__icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--m-radius-sm);
  background: var(--m-primary);
  color: var(--m-on-primary);
}

.m-target__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.m-target__caption,
.m-target__audience {
  font-size: var(--m-font-size-sm);
}

.m-target__caption {
  color: var(--m-text-muted);
}

.m-target__name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
