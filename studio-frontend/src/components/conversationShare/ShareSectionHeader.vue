<template>
  <header class="share-section-header">
    <Avatar :icon="icon" tone="soft" size="xl" />
    <h4 class="share-section-header__title">{{ title }}</h4>
    <CountBadge v-if="count !== null">{{ count }}</CountBadge>
    <slot name="actions" />
  </header>
</template>

<script>
import Avatar from "@/components/atoms/Avatar.vue"
import CountBadge from "@/components/atoms/CountBadge.vue"

export default {
  name: "ShareSectionHeader",
  components: { Avatar, CountBadge },
  props: {
    icon: { type: String, required: true },
    title: { type: String, required: true },
    // Left out: the section has nothing to count
    count: { type: [Number, String], default: null },
  },
}
</script>

<style lang="scss" scoped>
.share-section-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;

  &__title {
    margin: 0;
    flex: 1;
    color: var(--text-primary);
    font-size: 1rem;
    font-weight: 600;
  }
}
</style>
