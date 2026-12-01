<template>
  <FormInput :field="countUnit" :hint="hint" v-model="countUnit.value">
    <template v-if="$scopedSlots.hint" #hint>
      <slot name="hint" />
    </template>
    <template #content-after-input>
      <select
        v-model="unit.value"
        class="duration-input__step-selector"
        :aria-label="$t('duration_input.unit_label')">
        <option v-for="step of steps" :key="step" :value="step">
          {{ $tc(`duration_input.${step}`, pluralCount) }}
        </option>
      </select>
    </template>
  </FormInput>
</template>
<script>
import EMPTY_FIELD from "@/const/emptyField"
import FormInput from "@/components/molecules/FormInput.vue"

export default {
  props: {
    // A count followed by a unit, e.g. "30d"
    value: {
      type: String,
      required: true,
    },
    field: {
      type: Object,
      required: true,
    },
    // Help under the field, see FormInput; also as a hint slot
    hint: {
      type: String,
      default: null,
    },
    steps: {
      type: Array,
      default: () => {
        return ["m", "h", "d", "y"]
      },
    },
  },
  data() {
    return {
      countUnit: {
        ...EMPTY_FIELD,
        ...this.field,
        type: "number",
        value: 1,
        customParams: {
          min: 1,
          ...this.field.customParams,
        },
      },
      unit: {
        ...EMPTY_FIELD,
        value: "d",
      },
    }
  },
  computed: {
    // Plural while no count is typed
    pluralCount() {
      return Number(this.countUnit.value) || 2
    },
  },
  methods: {
    emitDuration() {
      this.$emit("input", this.countUnit.value + this.unit.value)
    },
  },
  components: {
    FormInput,
  },
  watch: {
    value: {
      handler(value) {
        const unit = value.slice(-1)
        const countUnit = value.slice(0, -1)
        this.unit.value = unit
        this.countUnit.value = countUnit
      },
      immediate: true,
    },
    // The parent validates its own field: its error is shown on the count
    "field.error": {
      handler(error) {
        this.countUnit.error = error
      },
      immediate: true,
    },
    "countUnit.value"() {
      this.emitDuration()
    },
    "unit.value"() {
      this.emitDuration()
    },
  },
}
</script>

<style lang="scss" scoped>
.duration-input__step-selector {
  min-width: auto;
}
</style>
