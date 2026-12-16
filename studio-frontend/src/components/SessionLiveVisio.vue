<template>
  <V2Layout :breadcrumbItems="breadcrumbItems">
    <template v-slot:breadcrumb-actions>
      <div class="flex1 flex gap-small align-center">
        <div style="font-style: italic">({{ quickSessionBot?.url }})</div>
        <div class="flex1"></div>
        <template v-if="!isSessionTerminated">
          <SessionLiveActions
            :session="session"
            :showStop="false"
            :showDelete="false"
            fakeStatus="active"
            :disablePauseResume="true" />
          <QuickSessionShare v-if="isFirstChannelLive" :session="session" />
          <Button
            v-if="editorIsMobile && isFirstChannelLive"
            @click="toggleEditorSidebar"
            variant="secondary"
            icon="person-simple-circle"
            :aria-expanded="String(editorSidebarOpen)"
            :aria-label="$t('session.detail_page.editor_sidebar_button')"
            :title="$t('session.detail_page.editor_sidebar_button')" />
          <IsMobile>
            <Button
              @click="$emit('onSave')"
              icon="stop"
              intent="destructive"
              variant="primary"
              :aria-label="$t('quick_session.live.save_button')"
              :title="$t('quick_session.live.save_button')" />
            <template #desktop>
              <Button
                @click="$emit('onSave')"
                :label="$t('quick_session.live.save_button')"
                variant="primary"
                size="sm" />
            </template>
          </IsMobile>
        </template>
      </div>
    </template>
    <div class="flex flex1 col">
      <SessionEnded v-if="isSessionTerminated" :session="session" />
      <SessionLiveNG
        v-else-if="isFirstChannelLive"
        ref="sessionLiveNG"
        :session="session"
        :websocketInstance="$apiEventWS"
        @buy-live-pack="isLivePackPurchaseOpen = true"
        @viewport-change="editorIsMobile = $event"
        @sidebar-open="editorSidebarOpen = $event" />
      <VisioPlaceholder v-else />
      <PackPurchaseModal
        v-model="isLivePackPurchaseOpen"
        :organizationId="session.organizationId"
        kind="live" />
    </div>
  </V2Layout>
</template>
<script>
import SessionLiveNG from "@/components/SessionLiveNG.vue"
import SessionLiveActions from "@/components/SessionLiveActions.vue"
import QuickSessionShare from "@/components/QuickSessionShare.vue"
import VisioPlaceholder from "@/components/molecules/VisioPlaceholder.vue"
import SessionEnded from "@/components/SessionEnded.vue"
import PackPurchaseModal from "@/components-cloud/PackPurchaseModal.vue"
import V2Layout from "@/layouts/v2-layout.vue"

export default {
  props: {
    session: {
      type: Object,
      required: true,
    },
    quickSessionBot: {
      type: Object,
      required: true,
    },
  },
  data() {
    return {
      // Pushed by the editor, at ITS breakpoint — the app's own isMobile
      // getter switches at 1100px, the editor's sidebar at 767px.
      editorIsMobile: false,
      editorSidebarOpen: false,
      isLivePackPurchaseOpen: false,
    }
  },
  computed: {
    breadcrumbItems() {
      return [
        {
          label: this.$t("breadcrumb.quickSession_visio"),
        },
      ]
    },
    // Ended or deleted elsewhere, see sessions/applySessionsUpdate
    isSessionTerminated() {
      return this.session.status === "terminated"
    },
    isFirstChannelLive() {
      return this.session.channels?.[0]?.enableLiveTranscripts
    },
  },
  methods: {
    toggleEditorSidebar() {
      this.$refs.sessionLiveNG.toggleSidebar()
    },
  },
  components: {
    SessionLiveNG,
    SessionLiveActions,
    QuickSessionShare,
    V2Layout,
    VisioPlaceholder,
    SessionEnded,
    PackPurchaseModal,
  },
}
</script>
