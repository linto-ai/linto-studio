<template>
  <div
    class="chip"
    :class="{ 'chip--removable': removable }"
    :primary="primary"
    :soft="soft"
    :red="red"
    :yellow="yellow"
    :style="style">
    <span class="chip__value text-cut">{{ value }}</span>
    <button
      v-if="removable"
      class="chip__remove custom flex align-center"
      type="button"
      :aria-label="removeLabel"
      :title="removeLabel"
      :disabled="disabled"
      @click.stop="$emit('remove')">
      <PhIcon name="x" weight="bold" :size="12" />
    </button>
  </div>
</template>
<script>
import { Fragment } from "vue-fragment"
// The component holds the markup; each app brings its own stylesheet for it
// (classic app: style/components/chip.scss, mobile app: mobile/style/chip.css).
// What a stylesheet styles is this contract:
// - root: .chip, with the variant as an attribute (primary, soft, red,
//   yellow) and .chip--removable when it offers its remove button
// - inside: .chip__value (the text), .chip__remove (the button)
export default {
  name: "Chip",
  props: {
    value: { type: String, default: "" },
    // Offers a button emitting "remove", named by removeLabel
    removable: { type: Boolean, default: false },
    removeLabel: { type: String, default: null },
    disabled: { type: Boolean, default: false },
    primary: { type: Boolean, default: false },
    soft: { type: Boolean, default: false },
    red: { type: Boolean, default: false },
    yellow: { type: Boolean, default: false },
    color: { type: String, default: null },
  },
  data() {
    return {}
  },
  mounted() {},
  computed: {
    style() {
      const res = {}
      if (this.color) {
        res.color = this.color
      }
      return res
    },
  },
  components: { Fragment },
}
</script>
