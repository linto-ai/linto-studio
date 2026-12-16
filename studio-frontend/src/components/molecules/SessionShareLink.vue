<template>
  <div class="session-share-link">
    <div class="session-share-link__qrcode">
      <Qrcode :value="link" />
    </div>
    <div class="flex col gap-small flex1">
      <FormInput :field="linkField" :value="link" readonly />
      <CopyButton
        :value="link"
        variant="primary"
        size="sm"
        block
        :label="$t('quick_session.share.copy_button')" />
    </div>
  </div>
</template>

<script>
import Qrcode from "@/components/atoms/Qrcode.vue"
import FormInput from "@/components/molecules/FormInput.vue"

// QR code and link of a shared session, with a button to copy the link.
export default {
  name: "SessionShareLink",
  props: {
    link: { type: String, required: true },
  },
  computed: {
    linkField() {
      return {
        value: this.link,
        label: this.$t("quick_session.share.link_label"),
      }
    },
  },
  components: { Qrcode, FormInput },
}
</script>

<style scoped>
.session-share-link {
  display: flex;
  align-items: center;
  gap: var(--medium-gap);
}

.session-share-link__qrcode {
  width: 160px;
  height: 160px;
  flex-shrink: 0;
  padding: var(--small-gap);
  border: var(--border-block);
  border-radius: var(--border-radius-sm);
  background-color: var(--neutral-0);
}
</style>
