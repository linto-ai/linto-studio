<template>
  <details class="m-access">
    <summary class="m-access__summary">
      <PhIcon name="users-three" size="sm" />
      <span class="m-grow">
        {{ $t("mobile.send.access", { right: rightLabel }) }}
      </span>
      <PhIcon name="caret-down" size="sm" class="m-access__caret" />
    </summary>
    <div class="m-access__body">
      <label class="m-access__field">
        <span>{{ $t("mobile.settings.members_right") }}</span>
        <select
          :value="value"
          @change="$emit('input', Number($event.target.value))">
          <option
            v-for="right in rights"
            :key="right.value"
            :value="right.value">
            {{ right.txt }}
          </option>
        </select>
      </label>
      <p class="m-muted m-access__note">{{ rightDescription }}</p>
    </div>
  </details>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import RIGHTS_LIST from "@/const/rigthsList.js"
import { MEMBERS_RIGHT_DESCRIPTION_KEYS } from "@/mobile/const/membersRightDescriptionKeys.js"

// The right the organization members get on the media, folded under a
// one-line summary. v-model: the right (RIGHTS_LIST value).
export default {
  name: "MembersRightField",
  components: { PhIcon },
  props: {
    value: { type: Number, required: true },
  },
  computed: {
    rights() {
      return RIGHTS_LIST((key) => this.$t(key))
    },
    rightLabel() {
      const right = this.rights.find((item) => item.value === this.value)
      return right ? right.txt.toLowerCase() : ""
    },
    rightDescription() {
      const key = MEMBERS_RIGHT_DESCRIPTION_KEYS[this.value]
      return key ? this.$t(`conversation.members_right_desc.${key}`) : ""
    },
  },
}
</script>

<style scoped>
.m-access {
  border-top: 1px solid var(--m-border);
}

.m-access__summary {
  min-height: var(--m-tap);
  display: flex;
  align-items: center;
  gap: var(--m-space-2);
  padding: 0 var(--m-space-3);
  font-size: var(--m-font-size-sm);
  cursor: pointer;
  list-style: none;
}

.m-access__summary::-webkit-details-marker {
  display: none;
}

.m-access__caret {
  transition: transform 0.15s;
}

.m-access[open] .m-access__caret {
  transform: rotate(180deg);
}

@media (prefers-reduced-motion: reduce) {
  .m-access__caret {
    transition: none;
  }
}

.m-access__body {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-2);
  padding: 0 var(--m-space-3) var(--m-space-3);
}

.m-access__field {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
  font-size: var(--m-font-size-sm);
  color: var(--m-text-muted);
}

.m-access__field select {
  font: inherit;
  font-size: var(--m-font-size);
  color: var(--m-text);
  min-height: 48px;
  padding: 0 var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius-sm);
  background: var(--m-surface);
}

.m-access__note {
  margin: 0;
  font-size: var(--m-font-size-sm);
}
</style>
