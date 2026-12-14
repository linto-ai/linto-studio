<template>
  <div class="media-explorer">
    <!-- Optional outer header slot -->
    <div v-if="$slots.header" class="media-explorer__header">
      <slot name="header" />
    </div>

    <!-- Main content area -->
    <div class="media-explorer__content">
      <!-- Media list header - sticky positioned -->
      <MediaExplorerHeader
        :selected-count="selectedCount"
        :total-count="totalCount"
        :loading="loading"
        :all-medias="medias"
        :selected-media-ids.sync="selectedMediaIds">
        <template #actions>
          <!-- Actions on the selected medias. A list replacing them renders
          a component even when it shows nothing: an empty slot falls back. -->
          <slot name="selection-actions" :selectedMedias="selectedMedias">
            <IsMobile>
              <div
                class="flex gap-small"
                v-if="selectedMedias.length > 0 && !isImpersonating">
                <ConversationShareMultiple
                  :selectedConversations="selectedMedias"
                  :userInfo="userInfo"
                  @unselect="unselectMedias" />
                <Button
                  @click="showDeleteModal = true"
                  :label="$t('media_explorer.delete')"
                  size="sm"
                  intent="destructive"
                  icon="trash"
                  variant="secondary" />
              </div>
              <template #desktop>
                <slot name="header-actions" v-if="$slots['header-actions']" />
              </template>
            </IsMobile>
          </slot>
        </template>
      </MediaExplorerHeader>

      <!-- Media list body -->
      <div
        class="media-explorer__body"
        :style="{ '--right-panel-width': rightPanelWidth + 'px' }">
        <!-- Main content area -->
        <div class="media-explorer__body__content">
          <slot name="before" />
          <Loading v-if="loading && !pageIsLoading" />
          <div v-if="!loading">
            <!-- Empty state -->
            <div v-if="medias.length === 0" class="media-explorer__body__empty">
              <slot name="empty">
                <div class="empty-state">
                  <p>{{ $t("media_explorer.no_media_found") }}</p>
                </div>
              </slot>
            </div>
            <!-- Media items -->
            <template v-for="(media, index) in medias">
              <slot
                name="item"
                :media="media"
                :index="index"
                :selectedMediaIds="selectedMediaIds"
                :setSelectedMediaIds="setSelectedMediaIds">
                <MediaExplorerItem
                  :key="`media-explorer-item-${media._id}-${index}`"
                  :media="media"
                  :selected-media-ids.sync="selectedMediaIds"
                  @share="handleShareAction"
                  @details="handleDetailsAction"
                  class="media-explorer__body__item" />
              </slot>
            </template>
          </div>
          <div
            v-if="!loading"
            ref="loadMoreSentinel"
            class="media-explorer__load-more-sentinel"
            aria-hidden="true" />
          <div v-if="loadingNextPage" class="loading-next-page">
            <p>Chargement de la page suivante</p>
          </div>
        </div>

        <!-- Right panel for desktop only -->
        <IsMobile>
          <template #desktop>
            <MediaExplorerRightPanel
              v-if="
                withRightPanel && selectedMedias.length > 0 && organizationId
              "
              :selected-medias="selectedMedias"
              :selected-media-ids.sync="selectedMediaIds"
              :active-tab.sync="panelActiveTab"
              @resize="handleRightPanelResize" />
          </template>
        </IsMobile>

        <ModalDeleteConversations
          v-if="showDeleteModal"
          :visible="showDeleteModal"
          :medias="selectedMedias"
          @close="showDeleteModal = false" />
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from "vuex"

import { mediaScopeMixin } from "@/mixins/mediaScope"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"

import MediaExplorerHeader from "@/components/MediaExplorerHeader.vue"
import MediaExplorerItem from "@/components/MediaExplorerItem.vue"
import MediaExplorerRightPanel from "@/components/MediaExplorerRightPanel.vue"
import Button from "@/components/atoms/Button.vue"
import ModalDeleteConversations from "@/components/ModalDeleteConversations.vue"
import ConversationShareMultiple from "@/components/ConversationShareMultiple.vue"
import Loading from "@/components/atoms/Loading.vue"
import IsMobile from "@/components/atoms/IsMobile.vue"

export default {
  mixins: [mediaScopeMixin, organizationStoreMixin],
  name: "MediaExplorer",
  components: {
    MediaExplorerHeader,
    MediaExplorerItem,
    MediaExplorerRightPanel,
    Button,
    ModalDeleteConversations,
    ConversationShareMultiple,
    Loading,
    IsMobile,
  },
  props: {
    medias: {
      type: Array,
      required: true,
    },
    loading: {
      type: Boolean,
      required: true,
    },
    loadingNextPage: {
      type: Boolean,
      default: false,
    },
    error: {
      type: [String, null],
      default: null,
    },
    // Details of the selected medias, beside the list (desktop only)
    withRightPanel: {
      type: Boolean,
      default: true,
    },
  },
  computed: {
    ...mapGetters("user", { userInfo: "getUserInfos" }),
    ...mapGetters("system", { pageIsLoading: "isLoading" }),
    ...mapGetters("organizations", ["isImpersonating"]),
    // The explorer shows the active organization's medias
    organizationId() {
      return this.activeOrganizationId
    },
    selectedMedias() {
      return this.medias.filter((m) => this.selectedMediaIds.includes(m._id))
    },
    selectedCount() {
      return this.selectedMediaIds.length
    },
    totalCount() {
      return this.medias.length
    },
    isAllSelected: {
      get() {
        return (
          this.selectedMediaIds.length === this.medias.length &&
          this.medias.length > 0
        )
      },
      set(val) {
        this.selectedMediaIds = val ? this.medias.map((m) => m._id) : []
      },
    },
    isPartiallySelected() {
      return (
        this.selectedMediaIds.length > 0 &&
        this.selectedMediaIds.length < this.medias.length
      )
    },
    hasMore() {
      return this.mediaListState?.pagination.hasMore ?? false
    },
  },
  data() {
    return {
      observer: null,
      showDeleteModal: false,
      rightPanelWidth: 500,
      selectedMediaIds: [],
      panelActiveTab: "overview",
      // Tab requested by a media action for the next selection change,
      // instead of the default reset to "overview"
      panelTabOverride: null,
    }
  },
  beforeDestroy() {
    this.cleanupObserver()
  },
  watch: {
    // Lazily load the users with the API keys so the owner of a media
    // created by an API key (e.g. an automated Meet transcription) shows
    // its real name and avatar instead of "Private user". Per
    // organization: the explorer stays mounted when it changes.
    organizationId: {
      handler(organizationId) {
        if (!organizationId) return
        this.loadOrganizationAllUsers().catch((error) =>
          console.error("Organization users load failed", error),
        )
      },
      immediate: true,
    },
    selectedMediaIds() {
      this.panelActiveTab = this.panelTabOverride ?? "overview"
      this.panelTabOverride = null
    },
    medias(newMedias) {
      // Clean up selectedMediaIds that no longer exist in the list
      const mediaIdSet = new Set(newMedias.map((m) => m._id))
      const cleaned = this.selectedMediaIds.filter((id) => mediaIdSet.has(id))
      if (cleaned.length !== this.selectedMediaIds.length) {
        this.selectedMediaIds = cleaned
      }
      // The list also changes outside of the loading flags (websocket
      // prepend/delete, silent reload): re-observe so a sentinel that is
      // already visible triggers the next page.
      if (this.hasMore && !this.loading && !this.loadingNextPage) {
        this.setupIntersectionObserver()
      }
    },
    "$route.fullPath"() {
      this.selectedMediaIds = []
    },
    loading: {
      immediate: true,
      handler(newValue, oldvalue) {
        if (newValue) {
          this.cleanupObserver()
        }

        if (oldvalue && !newValue) {
          if (this.hasMore) {
            this.setupIntersectionObserver()
          }
        }
      },
    },
    loadingNextPage: {
      immediate: true,
      handler(newValue, oldvalue) {
        if (newValue) {
          this.cleanupObserver()
        }

        if (oldvalue && !newValue) {
          if (this.hasMore) {
            this.setupIntersectionObserver()
          }
        }
      },
    },
  },
  methods: {
    ...mapOrgActions({ loadOrganizationAllUsers: "members/loadAllUsers" }),
    handleShareAction(mediaId) {
      this.panelTabOverride = "share"
      this.selectedMediaIds = [mediaId]
    },
    handleDetailsAction(mediaId) {
      // The selection watcher lands on the default "overview" tab
      this.selectedMediaIds = [mediaId]
    },
    unselectMedias(mediaIds) {
      this.selectedMediaIds = this.selectedMediaIds.filter(
        (id) => !mediaIds.includes(id),
      )
    },
    // Selection setter of the items rendered through the item slot
    setSelectedMediaIds(ids) {
      this.selectedMediaIds = ids
    },
    reset() {
      this.selectedMediaIds = []
    },
    setupIntersectionObserver() {
      if (this.observer) {
        this.cleanupObserver()
      }

      const options = {
        root: null, // maybe use "media-explorer__body__content"
        rootMargin: "100px", // Increase rootMargin for better UX
        threshold: 0.1, // Reduce threshold for earlier triggering
      }

      this.observer = new IntersectionObserver(this.handleIntersection, options)

      this.$nextTick(() => {
        this.observeLoadMoreSentinel()
      })
    },

    handleIntersection(entries) {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          this.$emit("load-more") // Emit without page number - let parent handle page logic
        }
      })
    },

    observeLoadMoreSentinel() {
      if (!this.observer || !this.$refs.loadMoreSentinel) return
      this.observer.observe(this.$refs.loadMoreSentinel)
    },

    handleRightPanelResize(width) {
      this.rightPanelWidth = width
    },

    cleanupObserver() {
      if (this.observer) {
        this.observer.disconnect()
        this.observer = null
      }
    },

    debounce(func, wait) {
      let timeout
      return function executedFunction(...args) {
        const later = () => {
          clearTimeout(timeout)
          func(...args)
        }
        clearTimeout(timeout)
        timeout = setTimeout(later, wait)
      }
    },
  },
}
</script>

<style scoped lang="scss">
.media-explorer {
  display: flex;
  flex-direction: column;
  position: relative;
  height: 100%;
}

.media-explorer__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-bottom: var(--border-block);
  background-color: var(--background-color, #fff);
}

.media-explorer__content {
  display: flex;
  flex-direction: column;
  flex: 1;
  height: 100%;
}

.media-explorer__body {
  display: flex;
  flex-direction: row;
  flex: 1;
  overflow: hidden;
  position: relative;
}

.media-explorer__body__content {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow-y: auto;
  padding: 0.25rem 0.5rem;
  position: relative;
  container-type: size;
  container-name: medias-list;
}

.media-explorer__body .media-explorer-right-panel {
  // position: absolute;
  // right: 0;
  // top: 0;
  // bottom: 0;
  // z-index: 1000;
  background-color: var(--background-color, #fff);
  border-left: var(--border-block);
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
  width: var(--right-panel-width, 500px);
  min-width: 500px;
  /* Minimum width to prevent too narrow panels */
  max-width: 50vw;
  /* Maximum 50% of viewport width */
  height: 100%;
  overflow-y: auto;
  overflow-x: auto;
  // transition:
  //   width 0.3s ease,
  //   box-shadow 0.3s ease;
}

.media-explorer__body__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  text-align: center;
  min-height: 25vh;
}

.media-explorer__body__item {
  margin: 0.25rem 0;
}

.media-explorer__load-more-sentinel {
  height: 1px;
  flex: none;
}

.empty-state {
  color: var(--text-muted, #666);
}

.empty-state p {
  margin: 0;
  font-size: 1rem;
}

.bulk-actions-hint {
  font-size: 0.875rem;
  color: var(--text-secondary);
  font-style: italic;
  padding: 0.25rem 0.5rem;
  background-color: var(--primary-soft);
  border-radius: 4px;
  border: 1px solid var(--primary-color);
}

@media only screen and (max-width: 1500px) {
  .media-explorer__body {
    flex-direction: column;
  }

  .media-explorer__body__content {
    margin-right: 0 !important;
    padding-right: 0.5rem !important;
    overflow-x: visible;
  }

  .media-explorer__body .media-explorer-right-panel {
    position: relative;
    width: 100% !important;
    min-width: unset !important;
    max-width: unset !important;
    border-left: none;
    border-top: var(--border-block);
    box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.08);
    max-height: 50vh;
  }
}

/* Amélioration pour les très petits écrans */
@media only screen and (max-width: 768px) {
  .media-explorer__body .media-explorer-right-panel {
    max-height: 60vh;
  }

  .media-explorer__body__content {
    padding: 0.25rem !important;
  }
}
</style>
