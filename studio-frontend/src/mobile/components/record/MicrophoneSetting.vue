<template>
  <div>
    <ListRow
      icon="microphone"
      :label="$t('mobile.record.microphone')"
      :hint="microphoneLabel"
      class="m-microphone-setting"
      @click="openPicker" />
    <MicrophoneSheet
      v-model="sheetOpen"
      :microphones="microphones"
      :loaded="microphonesLoaded"
      :current-id="value"
      @choose="choose" />
  </div>
</template>

<script>
import ListRow from "@/mobile/components/ListRow.vue"
import MicrophoneSheet from "@/mobile/components/record/MicrophoneSheet.vue"
import { listMicrophones } from "@/api/device/listMicrophones.js"

// The microphone of the next recordings, listed when the row is opened.
// v-model: the device id, null for the default input.
export default {
  name: "MicrophoneSetting",
  components: { ListRow, MicrophoneSheet },
  props: {
    value: { type: String, default: null },
  },
  data() {
    return { sheetOpen: false, microphones: [], microphonesLoaded: false }
  },
  computed: {
    microphoneLabel() {
      const chosen = this.microphones.find(
        (microphone) => microphone.deviceId === this.value,
      )
      return chosen?.label ?? this.$t("mobile.record.microphone_default")
    },
  },
  methods: {
    async openPicker() {
      this.sheetOpen = true
      if (this.microphonesLoaded) return
      this.microphones = await listMicrophones()
      this.microphonesLoaded = true
    },
    choose(deviceId) {
      this.sheetOpen = false
      this.$emit("input", deviceId)
    },
  },
}
</script>

<style scoped>
.m-microphone-setting {
  border-radius: var(--m-radius);
  box-shadow: var(--m-shadow-1);
}
</style>
