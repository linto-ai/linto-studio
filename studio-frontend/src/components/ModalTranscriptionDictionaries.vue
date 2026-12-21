<template>
  <Modal
    :value="value"
    :title="$t('media_explorer.panel.dictionaries_modal_title')"
    :withActions="false"
    size="lg"
    customModalClass="modal-transcription-dictionaries"
    @input="$emit('input', $event)">
    <HotwordDictionaries
      v-model="openDictionaryId"
      class="modal-transcription-dictionaries__dictionaries flex1"
      :dictionaries="identifiedDictionaries"
      readOnly />
  </Modal>
</template>

<script>
import HotwordDictionaries from "@/components/HotwordDictionaries.vue"
import Modal from "@/components/molecules/Modal.vue"

// The dictionaries a transcription was started with, as copied then. v-model:
// whether the modal is open.
export default {
  name: "ModalTranscriptionDictionaries",
  components: { HotwordDictionaries, Modal },
  props: {
    value: { type: Boolean, default: false },
    // { name, words } copies, without _id
    dictionaries: { type: Array, required: true },
  },
  data() {
    return { openDictionaryId: null }
  },
  computed: {
    // By position: two copies may share a name
    identifiedDictionaries() {
      return this.dictionaries.map((dictionary, index) => ({
        ...dictionary,
        _id: String(index),
      }))
    },
  },
}
</script>

<style lang="scss" scoped>
.modal-transcription-dictionaries__dictionaries {
  border: 1px solid var(--neutral-20);
  border-radius: var(--border-radius-sm);
}
</style>

<style lang="scss">
// One height whatever the dictionary: its words scroll inside
.modal-transcription-dictionaries.lg {
  height: min(40rem, calc(100% - 4rem));
}
</style>
