<template>
  <div class="m-page">
    <PageHeader :title="$t('mobile.home.record_title')" />
    <main class="m-page__content m-record-page">
      <RecordingStage
        :microphone-id="microphoneId"
        @state-change="stageState = $event"
        @stopped="stoppedRecordingId = $event" />
      <MicrophoneSetting
        v-if="canChooseMicrophone"
        v-show="!stageBusy"
        :value="microphoneId"
        @input="chooseMicrophone" />
      <RecordingLibrary />
    </main>
    <StopRecordingFlow v-model="stoppedRecordingId" />
  </div>
</template>

<script>
import PageHeader from "@/mobile/components/PageHeader.vue"
import RecordingStage from "@/mobile/components/record/RecordingStage.vue"
import MicrophoneSetting from "@/mobile/components/record/MicrophoneSetting.vue"
import RecordingLibrary from "@/mobile/components/record/RecordingLibrary.vue"
import StopRecordingFlow from "@/mobile/components/record/StopRecordingFlow.vue"
import {
  readMicrophonePreference,
  saveMicrophonePreference,
} from "@/api/localStorage/microphonePreference.js"
import { IS_NATIVE_APP } from "@/mobile/const/appTarget.js"

// Stage states during which the microphone cannot change: the recording
// screen takes its place.
const BUSY_STAGE_STATES = ["starting", "recording", "paused"]

// The Record page: lays out the recording stage, the microphone, the
// recordings on the phone, and opens the stop sheet when a recording
// stops. Nothing about the sending is decided here: the stop sheet and the
// send page ask for it. It never sees the recorder (RecordingStage) nor
// writes the recordings (mobileRecordings).
export default {
  name: "MobileRecord",
  components: {
    PageHeader,
    RecordingStage,
    MicrophoneSetting,
    RecordingLibrary,
    StopRecordingFlow,
  },
  data() {
    return {
      microphoneId: readMicrophonePreference(),
      // The native recorder always uses the phone's default input.
      canChooseMicrophone: !IS_NATIVE_APP,
      stageState: "idle",
      stoppedRecordingId: null,
    }
  },
  computed: {
    stageBusy() {
      return BUSY_STAGE_STATES.includes(this.stageState)
    },
  },
  created() {
    this.$store.dispatch("mobileRecordings/load")
  },
  methods: {
    chooseMicrophone(deviceId) {
      this.microphoneId = deviceId
      saveMicrophonePreference(deviceId)
    },
  },
}
</script>

<style scoped>
.m-record-page {
  gap: var(--m-space-4);
}
</style>
