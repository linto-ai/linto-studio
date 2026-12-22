<template>
  <dialog
    ref="dialog"
    class="m-sheet"
    :aria-label="label || title"
    @close="onNativeClose"
    @click="closeOnBackdrop">
    <div class="m-sheet__panel">
      <span class="m-sheet__handle" aria-hidden="true"></span>
      <header v-if="title || $slots.header" class="m-sheet__header">
        <h2 v-if="title" class="m-sheet__title">{{ title }}</h2>
        <slot name="header" />
      </header>
      <div class="m-sheet__body">
        <slot />
      </div>
      <footer v-if="$slots.footer" class="m-sheet__footer">
        <slot name="footer" />
      </footer>
    </div>
  </dialog>
</template>

<script>
// Native <dialog> shown from the bottom. v-model drives showModal()/close();
// the watch is the only way to reach the imperative dialog API. The content
// scrolls when it is taller than the screen; the title and the "header"
// slot stay at the top, the "footer" slot (the sheet's main action) at the
// bottom, under a full-width line.
export default {
  name: "BottomSheet",
  props: {
    value: { type: Boolean, default: false },
    title: { type: String, default: "" },
    // Accessible name of a sheet drawing its own heading (no title).
    label: { type: String, default: "" },
  },
  watch: {
    value(open) {
      open ? this.open() : this.close()
    },
  },
  mounted() {
    if (this.value) this.open()
  },
  methods: {
    open() {
      if (!this.$refs.dialog.open) this.$refs.dialog.showModal()
    },
    close() {
      if (this.$refs.dialog.open) this.$refs.dialog.close()
    },
    onNativeClose() {
      this.$emit("input", false)
    },
    closeOnBackdrop(event) {
      if (event.target === this.$refs.dialog) this.close()
    },
  },
}
</script>

<style scoped>
.m-sheet {
  position: fixed;
  inset: auto 0 0 0;
  width: 100%;
  max-width: 100%;
  max-height: 85dvh;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
}

.m-sheet::backdrop {
  background: var(--m-scrim);
}

.m-sheet__panel {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
  max-height: 85dvh;
  padding: var(--m-space-2) 0 calc(var(--m-space-6) + var(--m-safe-bottom));
  border-radius: var(--m-radius-lg) var(--m-radius-lg) 0 0;
  background: var(--m-surface);
  box-shadow: var(--m-shadow-sheet);
}

.m-sheet__handle {
  flex: none;
  width: 36px;
  height: 4px;
  margin: 0 auto;
  border-radius: 2px;
  background: var(--m-border);
}

.m-sheet__header {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
  padding: 0 var(--m-space-4);
}

.m-sheet__title {
  font-size: var(--m-font-size-lg);
}

/* The padding keeps the focus rings of the edge controls clear of the
   scroll area's clipping. */
.m-sheet__body {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
  min-height: 0;
  overflow-y: auto;
  padding: var(--m-space-1) var(--m-space-4);
}

.m-sheet__footer {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: var(--m-space-2);
  padding: var(--m-space-3) var(--m-space-4) 0;
  border-top: 1px solid var(--m-divider);
}
</style>
