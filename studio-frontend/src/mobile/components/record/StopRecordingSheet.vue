<template>
  <BottomSheet
    :value="value"
    :title="$t('mobile.record.finished')"
    @input="onInput">
    <p class="m-muted m-stop__summary">
      <PhIcon name="device-mobile" size="xs" />
      {{ summary }}
    </p>
    <RecordingPlayer v-if="value" :open-audio="openAudio" />
    <NotificationBanner
      v-if="quiet"
      variant="warning"
      icon="warning"
      align="start"
      role="status">
      {{ $t("mobile.record.quiet_warning") }}
    </NotificationBanner>
    <NotificationBanner
      v-if="!online"
      variant="warning"
      icon="wifi-slash"
      align="start"
      role="status">
      {{ $t("mobile.record.offline_send") }}
    </NotificationBanner>
    <!-- Nothing leaves the phone from here: "Send" leads to the
         transcription options, closing the sheet keeps the recording on
         the phone. Enter in the name field goes on too, so the keyboard
         covering the button does not block anything. -->
    <form class="m-stop" @submit.prevent="send">
      <label class="m-stop__field">
        <span>{{ $t("mobile.record.name") }}</span>
        <input
          v-model="name"
          type="text"
          required
          maxlength="200"
          enterkeyhint="next" />
      </label>
      <section v-if="organization" class="m-stop__target">
        <h3 class="m-stop__label">{{ $t("mobile.send.send_to") }}</h3>
        <OrganizationTarget
          :name="organization.name"
          :personal="organization.personal"
          :member-count="organization.memberCount"
          :changeable="changeable"
          @change="$emit('change-organization')">
          <MembersRightField
            :value="membersRight"
            @input="$emit('update:members-right', $event)" />
        </OrganizationTarget>
      </section>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        icon-right="caret-right"
        :disabled="!canSend"
        :label="
          organization
            ? $t('mobile.send.send_to_organization', {
                name: organization.name,
              })
            : $t('mobile.record.finish')
        " />
      <Button
        variant="secondary"
        size="lg"
        block
        icon="device-mobile"
        :label="$t('mobile.send.keep_on_phone')"
        @click="keep" />
    </form>
    <div v-if="confirmingDiscard" class="m-stop__discard">
      <Button
        ref="confirmDiscard"
        variant="primary"
        intent="destructive"
        icon="trash"
        :label="$t('mobile.record.discard_confirm')"
        @click="$emit('discard')" />
      <Button
        variant="transparent"
        :label="$t('mobile.common.cancel')"
        @click="cancelDiscard" />
    </div>
    <div v-else class="m-stop__discard">
      <Button
        variant="text"
        intent="destructive"
        icon="trash"
        :label="$t('mobile.send.delete_recording')"
        @click="askDiscard" />
    </div>
  </BottomSheet>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import BottomSheet from "@/mobile/components/BottomSheet.vue"
import RecordingPlayer from "@/mobile/components/record/RecordingPlayer.vue"
import OrganizationTarget from "@/mobile/components/record/send/OrganizationTarget.vue"
import MembersRightField from "@/mobile/components/record/send/MembersRightField.vue"

// The end of a recording: listen, name it, then send it to an organization
// ("send", which leads to the transcription options), keep it on the phone
// ("keep", also when the sheet is dismissed) or delete it ("discard").
export default {
  name: "StopRecordingSheet",
  components: {
    PhIcon,
    NotificationBanner,
    BottomSheet,
    RecordingPlayer,
    OrganizationTarget,
    MembersRightField,
  },
  props: {
    value: { type: Boolean, default: false },
    defaultName: { type: String, required: true },
    summary: { type: String, default: "" },
    online: { type: Boolean, default: true },
    // Opens the recording's audio for the player (see RecordingPlayer).
    openAudio: { type: Function, required: true },
    quiet: { type: Boolean, default: false },
    // Where it would be sent: { name, personal, memberCount }, null when
    // the user can send nowhere.
    organization: { type: Object, default: null },
    // Whether the user has another organization to choose.
    changeable: { type: Boolean, default: false },
    membersRight: { type: Number, required: true },
    canSend: { type: Boolean, default: false },
  },
  data() {
    return {
      name: this.defaultName,
      confirmingDiscard: false,
    }
  },
  // The sheet stays mounted from one recording to the next: each opening
  // starts again from the recording's own name.
  watch: {
    value(open) {
      if (!open) return
      this.confirmingDiscard = false
      this.name = this.defaultName
    },
  },
  methods: {
    send() {
      if (!this.canSend) return
      this.$emit("send", { name: this.name })
    },
    keep() {
      this.$emit("keep", { name: this.name })
    },
    // Dismissed: kept with the name typed so far.
    onInput(open) {
      if (!open) this.keep()
    },
    async askDiscard() {
      this.confirmingDiscard = true
      await this.$nextTick()
      this.$refs.confirmDiscard.$el.focus()
    },
    cancelDiscard() {
      this.confirmingDiscard = false
    },
  },
}
</script>

<style scoped>
.m-stop__summary {
  display: flex;
  align-items: center;
  gap: var(--m-space-1);
  margin: 0;
}

.m-stop {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-3);
}

.m-stop__field {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
  font-size: var(--m-font-size-sm);
  color: var(--m-text-muted);
}

.m-stop__field input {
  font: inherit;
  font-size: var(--m-font-size);
  color: var(--m-text);
  min-height: 48px;
  padding: 0 var(--m-space-3);
  border: 1px solid var(--m-border);
  border-radius: var(--m-radius-sm);
  background: var(--m-surface);
}

.m-stop__target {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
}

.m-stop__label {
  margin: 0;
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

.m-stop__discard {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--m-space-2);
}
</style>
