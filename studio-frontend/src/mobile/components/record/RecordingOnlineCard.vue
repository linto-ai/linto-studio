<template>
  <p v-if="missing" class="m-muted m-online__missing">
    <PhIcon name="cloud-slash" size="sm" />
    {{ $t("mobile.library.transcript_missing") }}
  </p>
  <section v-else class="m-online" :aria-labelledby="titleId">
    <h3 :id="titleId" class="m-online__title">
      <PhIcon name="cloud-check" size="sm" class="m-online__icon" />
      {{ $t("mobile.library.also_online") }}
    </h3>
    <p class="m-online__organization">{{ organizationName }}</p>
    <p class="m-muted m-online__details">{{ details }}</p>
    <Button
      v-if="transcriptReady"
      variant="secondary"
      block
      icon-right="arrow-square-out"
      :to="{ name: 'conversation', params: { conversationId } }"
      :label="$t('mobile.library.open_transcript')" />
    <div v-if="readyDocuments.length > 0" class="m-online__documents">
      <ListRow
        v-for="document in readyDocuments"
        :key="document._id"
        icon="file-pdf"
        :label="documentLabel(document)"
        :hint="$t('mobile.library.share_document')"
        :chevron="false"
        @click="$emit('share-document', { conversation, document })" />
    </div>
  </section>
</template>

<script>
import PhIcon from "@/components/atoms/PhIcon.vue"
import ListRow from "@/mobile/components/ListRow.vue"
import { loadRecordingLinks } from "@/mobile/services/library/loadRecordingLinks.js"
import { formatMediaDate } from "@/mobile/tools/formatMediaDate.js"

// The server side of a recording sent and kept on the phone: where it was
// sent and when, where its transcription stands, the way to it, and the
// documents generated on it ("share-document"). A conversation deleted
// on the server is said so; the local audio stays.
export default {
  name: "RecordingOnlineCard",
  components: { PhIcon, ListRow },
  props: {
    conversationId: { type: String, required: true },
    organizationName: { type: String, required: true },
    sentAt: { type: Number, default: null },
  },
  data() {
    return { loading: true, conversation: null, missing: false, documents: [] }
  },
  computed: {
    titleId() {
      return `recording-online-${this._uid}`
    },
    transcriptReady() {
      return this.conversation?.jobs?.transcription?.state === "done"
    },
    readyDocuments() {
      return this.documents.filter((document) => document.status === "complete")
    },
    details() {
      const sent = this.sentAt
        ? this.$t("mobile.library.sent_on", {
            date: formatMediaDate(this.sentAt, this.$i18n.locale),
          })
        : ""
      return [sent, this.transcriptionState].filter(Boolean).join(" · ")
    },
    transcriptionState() {
      switch (true) {
        case this.loading:
          return this.$t("mobile.common.loading")
        case !this.conversation:
          return this.$t("mobile.library.links_failed")
        case this.transcriptReady:
          return this.$t("mobile.library.transcription_done")
        default:
          return this.$t("mobile.library.transcription_processing")
      }
    },
  },
  async created() {
    const links = await loadRecordingLinks(this.conversationId)
    this.conversation = links.conversation
    this.missing = links.missing
    this.documents = links.documents
    this.loading = false
  },
  methods: {
    documentLabel(document) {
      return document.flavorName || document.format
    },
  },
}
</script>

<style scoped>
.m-online {
  display: flex;
  flex-direction: column;
  gap: var(--m-space-1);
  padding: var(--m-space-3);
  border: 1px solid var(--m-primary);
  border-radius: var(--m-radius);
  background: var(--m-primary-soft);
}

.m-online__title {
  display: flex;
  align-items: center;
  gap: var(--m-space-1);
  margin: 0;
  font-size: var(--m-font-size-sm);
  font-weight: 600;
}

/* The primary color is too light for small text (AA): it tints the icon
   only. */
.m-online__icon {
  color: var(--m-primary);
}

.m-online__organization {
  margin: var(--m-space-1) 0 0;
  font-weight: 600;
}

.m-online__details {
  margin: 0 0 var(--m-space-2);
  font-size: var(--m-font-size-sm);
}

.m-online__documents {
  margin-top: var(--m-space-2);
  border-radius: var(--m-radius-sm);
  overflow: hidden;
}

.m-online__missing {
  display: flex;
  align-items: center;
  gap: var(--m-space-2);
  margin: 0;
}
</style>
