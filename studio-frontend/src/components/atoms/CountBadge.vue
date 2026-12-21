<template>
  <span class="count-badge">
    <slot></slot>
  </span>
</template>

<script>
// The component holds the markup; each app brings its own stylesheet for it
// (classic app: style/components/count-badge.scss, mobile app:
// mobile/style/count-badge.css). What a stylesheet styles is this contract:
// - root: .count-badge, holding the number
export default {
  name: "CountBadge",
}
</script>
