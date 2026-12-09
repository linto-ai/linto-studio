<template>
  <div class="backend-list-editor">
    <p class="backend-list-editor__help">
      {{ $t("backend_list_editor.help") }}
    </p>

    <ol v-if="backends.length" class="backend-list-editor__list">
      <li v-for="(backend, index) in backends" :key="index" class="backend-row">
        <label class="backend-row__field backend-row__name">
          <span class="backend-row__label">
            {{ index + 1 }}. {{ $t("backend_list_editor.name") }}
          </span>
          <input
            type="text"
            :value="backend.name"
            :class="{ error: errors[index].name }"
            placeholder="voxtral-1"
            @input="update(index, { name: $event.target.value })" />
          <span v-if="errors[index].name" class="backend-row__error">
            {{ $t(`backend_list_editor.errors.name_${errors[index].name}`) }}
          </span>
        </label>

        <label class="backend-row__field backend-row__capacity">
          <span class="backend-row__label">
            {{ $t("backend_list_editor.capacity") }}
          </span>
          <input
            type="text"
            inputmode="numeric"
            :value="backend.capacity"
            :class="{ error: errors[index].capacity }"
            :placeholder="$t('backend_list_editor.capacity_placeholder')"
            @input="update(index, { capacity: $event.target.value })" />
          <span v-if="errors[index].capacity" class="backend-row__error">
            {{ $t("backend_list_editor.errors.capacity_invalid") }}
          </span>
        </label>

        <div class="backend-row__actions">
          <Button
            icon="arrow-up"
            variant="transparent"
            size="sm"
            :class="{ 'backend-row__hidden': index === 0 }"
            :title="$t('backend_list_editor.move_up')"
            @click="move(index, -1)" />
          <Button
            icon="arrow-down"
            variant="transparent"
            size="sm"
            :class="{
              'backend-row__hidden': index === backends.length - 1,
            }"
            :title="$t('backend_list_editor.move_down')"
            @click="move(index, 1)" />
          <Button
            icon="trash"
            variant="transparent"
            intent="destructive"
            size="sm"
            :title="$t('backend_list_editor.remove')"
            @click="remove(index)" />
        </div>

        <label class="backend-row__field backend-row__endpoint">
          <span class="backend-row__label">
            {{ $t("backend_list_editor.endpoint") }}
          </span>
          <input
            type="text"
            :value="backend.endpoint"
            :class="{ error: errors[index].endpoint }"
            placeholder="ws://..."
            @input="update(index, { endpoint: $event.target.value })" />
          <span v-if="errors[index].endpoint" class="backend-row__error">
            {{ $t("backend_list_editor.errors.endpoint_required") }}
          </span>
        </label>
      </li>
    </ol>

    <Button
      icon="plus"
      :label="$t('backend_list_editor.add')"
      size="sm"
      @click="add" />
  </div>
</template>

<script>
import Button from "@/components/atoms/Button.vue"
import {
  nextBackendName,
  parseCapacity,
  validateBackends,
} from "@/tools/transcriberProfileBackends.js"

export default {
  name: "BackendListEditor",
  components: { Button },
  props: {
    value: {
      type: Array,
      default: () => [],
    },
    defaultEndpoint: {
      type: String,
      default: "",
    },
  },
  computed: {
    backends() {
      return Array.isArray(this.value) ? this.value : []
    },
    errors() {
      return validateBackends(this.backends)
    },
  },
  methods: {
    update(index, changes) {
      const backend = { ...this.backends[index], ...changes }
      if ("capacity" in changes) {
        backend.capacity = parseCapacity(changes.capacity)
        if (backend.capacity === undefined) delete backend.capacity
      }
      const backends = [...this.backends]
      backends[index] = backend
      this.$emit("input", backends)
    },
    add() {
      this.$emit("input", [
        ...this.backends,
        {
          name: nextBackendName(this.backends),
          endpoint: this.defaultEndpoint,
        },
      ])
    },
    remove(index) {
      this.$emit(
        "input",
        this.backends.filter((_, i) => i !== index),
      )
    },
    move(index, offset) {
      const backends = [...this.backends]
      const [backend] = backends.splice(index, 1)
      backends.splice(index + offset, 0, backend)
      this.$emit("input", backends)
    },
  },
}
</script>

<style scoped>
.backend-list-editor {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--small-gap);
}

.backend-list-editor__help {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--text-secondary);
}

.backend-list-editor__list {
  display: flex;
  flex-direction: column;
  gap: var(--small-gap);
  align-self: stretch;
  margin: 0;
  padding: 0;
  list-style: none;
}

.backend-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 8rem auto;
  grid-template-areas:
    "name capacity actions"
    "endpoint endpoint endpoint";
  gap: var(--small-gap);
  padding: var(--small-gap);
  border: var(--border-block);
  border-radius: 4px;
}

.backend-row__name {
  grid-area: name;
}

.backend-row__capacity {
  grid-area: capacity;
}

.backend-row__actions {
  grid-area: actions;
  display: flex;
  align-items: flex-end;
}

.backend-row__endpoint {
  grid-area: endpoint;
}

.backend-row__field {
  display: flex;
  flex-direction: column;
  gap: var(--tiny-gap);
  min-width: 0;
}

.backend-row__field input {
  min-width: 0;
  width: 100%;
  font-family: inherit;
}

.backend-row__field input.error {
  border-color: var(--danger-color);
}

.backend-row__hidden {
  visibility: hidden;
}

.backend-row__label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text-secondary);
}

.backend-row__error {
  font-size: var(--text-sm);
  color: var(--danger-color);
}

@media (max-width: 480px) {
  .backend-row {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "name name"
      "capacity actions"
      "endpoint endpoint";
  }
}
</style>
