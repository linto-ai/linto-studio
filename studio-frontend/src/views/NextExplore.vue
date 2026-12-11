<template>
  <LayoutV2 customClass="explore-next">
    <MediaExplorer
      v-if="medias"
      :medias="medias"
      :loading="loading || pageIsLoading"
      :loadingNextPage="loadingNextPage"
      enable-pagination
      class="relative"
      @load-more="handleLoadMore">
      <template #before v-if="trash">
        <NotificationBanner variant="info" icon="info" align="start">
          {{ $t("media_explorer.trash.hint") }}
          <template #actions v-if="canEmptyTrash">
            <Modal
              :title="$t('media_explorer.trash.empty_button')"
              size="sm"
              withActionDelete
              :withActionApply="false"
              :textActionDelete="$t('media_explorer.trash.empty_button')"
              @delete="emptyTrash">
              <template #trigger="{ open }">
                <Button
                  @click="open"
                  :label="$t('media_explorer.trash.empty_button')"
                  size="sm"
                  intent="destructive"
                  icon="trash"
                  variant="secondary" />
              </template>
              <p>{{ $t("media_explorer.trash.empty_warning") }}</p>
            </Modal>
          </template>
        </NotificationBanner>
      </template>
      <template #empty v-if="trash || processing || showProcessingHint">
        <div v-if="trash" class="explore-next__empty">
          {{ $t("media_explorer.trash.empty") }}
        </div>
        <div
          v-else-if="processing"
          class="explore-next__empty flex col align-center gap-small">
          <span>{{ $t("media_explorer.all_processed") }}</span>
          <router-link class="underline" :to="mediasRoute">
            {{ $t("media_explorer.back_to_medias") }}
          </router-link>
        </div>
        <div v-else class="explore-next__empty flex col align-center gap-small">
          <span>{{ processingHint }}</span>
          <router-link
            class="underline"
            :to="{
              name: 'explore-processing',
              params: { organizationId: currentOrganizationScope },
            }">
            {{ $t("media_explorer.processing_link") }}
          </router-link>
        </div>
      </template>
    </MediaExplorer>
  </LayoutV2>
</template>

<script>
import { mapGetters } from "vuex"

import LayoutV2 from "@/layouts/v2-layout.vue"
import MediaExplorer from "@/components/MediaExplorer.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import Modal from "@/components/molecules/Modal.vue"
import { bus } from "@/main"

import { convRoleMixin } from "@/mixins/convRole.js"
import { mediaScopeMixin } from "@/mixins/mediaScope"
import { computePluralChoice } from "@/tools/computePluralChoice"

// Stops the infinite scroll from hammering the API when the next page keeps
// failing: the observer fires again as soon as loadingNextPage is reset.
const MAX_NEXT_PAGE_ATTEMPTS = 3

export default {
  name: "NextExplore",
  components: {
    LayoutV2,
    MediaExplorer,
    NotificationBanner,
    Modal,
  },
  mixins: [convRoleMixin, mediaScopeMixin],
  props: {
    userInfo: { type: Object, required: true },
    currentOrganizationScope: { type: String, required: true },
    processing: { type: Boolean, default: false },
    trash: { type: Boolean, default: false },
  },
  data() {
    return {
      loading: true,
      loadingNextPage: false,
      nextPageFailedAttempts: 0,
    }
  },
  computed: {
    medias() {
      return this.$store.getters[`${this.storeScope}/all`]
    },
    search() {
      return this.$store.getters[`${this.storeScope}/search`]
    },
    sidebarFilterTagIds() {
      return this.mediaListState?.sidebarFilterTagIds ?? []
    },
    sortField() {
      return this.$store.getters[`${this.storeScope}/getSortField`]
    },
    sortOrder() {
      return this.$store.getters[`${this.storeScope}/getSortOrder`]
    },
    ...mapGetters("system", { pageIsLoading: "isLoading" }),
    ...mapGetters("organizations", ["isImpersonating"]),
    canEmptyTrash() {
      return this.medias.length > 0 && !this.isImpersonating
    },
    // Organization inbox or one of its folders, as opposed to a search, the
    // processing tab, the trash, favorites or shared.
    browsingOrgFolders() {
      return this.getCurrentMediaList === "done" && !this.hasActiveSearch
    },
    // Medias still transcribing live in the processing tab: say so instead of
    // leaving an inbox or folder looking empty.
    showProcessingHint() {
      return this.browsingOrgFolders && this.processingCount > 0
    },
    mediasRoute() {
      return {
        name: "explore",
        params: { organizationId: this.currentOrganizationScope },
      }
    },
    processingHint() {
      const count = this.processingCount
      return this.$tc(
        "media_explorer.no_media_found_processing",
        computePluralChoice(count, this.$i18n.locale),
        { count },
      )
    },
    // undefined: every folder (search, processing, favorites, shared); null: the
    // inbox, unfiled conversations only; otherwise the selected folder.
    effectiveFolderId() {
      if (!this.browsingOrgFolders) return undefined
      return this.$route.params.folderId || null
    },
    // Everything the list request depends on, compared by value: the list is
    // reloaded once per change, however many of its parts change together
    // (route, media list, search, tags, sort). The organization is the
    // route's one, the source of truth.
    listQuery() {
      return JSON.stringify({
        organizationId: this.currentOrganizationScope,
        mediaList: this.getCurrentMediaList,
        folderId: this.effectiveFolderId,
        search: this.search,
        tagIds: this.selectedTagsIds,
        sidebarTagIds: this.sidebarFilterTagIds,
        sortField: this.sortField,
        sortOrder: this.sortOrder,
      })
    },
  },
  mounted() {
    this.subscribeOrganizationEvents()
    this.reloadMedias()
    bus.$on("conversation_folder_changed", this.onConversationFolderChanged)
  },
  beforeDestroy() {
    this._abortCtrl?.abort()
    this.$apiEventWS.unSubscribeMediaUdate()
    bus.$off("conversation_folder_changed", this.onConversationFolderChanged)
    clearTimeout(this._folderChangedTimer)
  },
  methods: {
    subscribeOrganizationEvents() {
      if (this.isOrganizationMediaList) {
        // Folder events need no subscription: ApiEventWebSocket routes them
        // to their organization's store from the connection on
        this.$apiEventWS.subscribeMediaUpdate(this.currentOrganizationScope)
      }
    },
    onConversationFolderChanged({
      conversationIds,
      fromFolderId,
      toFolderId,
      organizationId,
    }) {
      // A move in another organization the socket also listens to: no
      // effect on this organization's list (favorites and shared span
      // organizations)
      const isOtherOrganization =
        organizationId && organizationId !== this.currentOrganizationScope
      if (this.isOrganizationMediaList && isOtherOrganization) return
      const current = this.effectiveFolderId
      const affected =
        current === undefined ||
        fromFolderId === undefined ||
        current === fromFolderId ||
        current === toFolderId
      if (!affected) return
      clearTimeout(this._folderChangedTimer)
      this._folderChangedTimer = setTimeout(() => {
        // Our own move is already greyed in place: skip the reload so the
        // infinite-scroll list isn't truncated and the greying stays.
        const medias = this.$store.getters[`${this.storeScope}/all`]
        const isOwnMove =
          conversationIds?.length &&
          conversationIds.every((id) =>
            medias.some((m) => m._id === id && m._movedOut),
          )
        if (isOwnMove) return
        this.reloadMedias({ silent: true })
      }, 300)
    },
    async reloadMedias({ silent = false } = {}) {
      this._abortCtrl?.abort()
      const ctrl = (this._abortCtrl = new AbortController())
      this._requestedListQuery = this.listQuery
      this.nextPageFailedAttempts = 0
      if (!silent) this.loading = true
      try {
        await this.$store.dispatch(`${this.storeScope}/load`, {
          folderId: this.effectiveFolderId,
          signal: ctrl.signal,
        })
      } catch (e) {
        if (ctrl.signal.aborted) return
        throw e
      } finally {
        // Also when silent: it may have aborted a non-silent reload whose
        // spinner is still on.
        if (!ctrl.signal.aborted) {
          this.loading = false
          this.$store.dispatch("system/setIsLoading", false)
        }
      }
    },
    emptyTrash() {
      return this.$store.dispatch(`${this.storeScope}/emptyTrash`)
    },
    // The last media of the processing tab just finished: its sidebar entry
    // disappears too, so the user is told and sent back to the medias.
    notifyAllProcessed() {
      this.$store.dispatch("system/addNotification", {
        message: this.$t("media_explorer.all_processed"),
        type: "success",
        timeout: 5000,
        closable: true,
      })
      this.$router.push(this.mediasRoute)
    },
    async handleLoadMore() {
      if (this.nextPageFailedAttempts >= MAX_NEXT_PAGE_ATTEMPTS) return
      this.loadingNextPage = true
      const loaded = await this.$store.dispatch(
        `${this.storeScope}/loadNextPage`,
        { folderId: this.effectiveFolderId },
      )
      this.nextPageFailedAttempts = loaded ? 0 : this.nextPageFailedAttempts + 1
      this.loadingNextPage = false
    },
  },
  watch: {
    // The route's organization, the source of truth. The list is reloaded by
    // listQuery.
    currentOrganizationScope(newOrgId, oldOrgId) {
      if (newOrgId && newOrgId !== oldOrgId) {
        this.$apiEventWS.unSubscribeMediaUdate()
        this.subscribeOrganizationEvents()
      }
    },
    "medias.length"(count, previousCount) {
      if (!this.processing || this.loading) return
      if (previousCount > 0 && count === 0) this.notifyAllProcessed()
    },
    // The sidebar tag filters do not outlive a navigation (listQuery reloads
    // the list if some were set). A navigation that leaves the list as is,
    // such as a query parameter opening a modal, reloads nothing: stop the
    // loader the router started, as reloadMedias would.
    $route() {
      this.$store.dispatch(`${this.storeScope}/clearSidebarFilterTagIds`)
      if (!this.loading && this.listQuery === this._requestedListQuery) {
        this.$store.dispatch("system/setIsLoading", false)
      }
    },
    listQuery() {
      this.reloadMedias()
    },
    // ApiEventWebSocket re-watches the media by itself after an outage, but
    // what happened during it is lost: reload the list (back to the first
    // page, accepted for such a rare event). The sidebar reloads its count.
    "$apiEventWS.state.reconnectionCount"() {
      this.reloadMedias({ silent: true })
    },
  },
}
</script>

<style lang="scss">
.explore-next {
  .main__content {
    padding: 0;
  }
}

.explore-next__empty {
  color: var(--text-muted, #666);
}

.explore-next__infinite-loading {
  text-align: center;
  padding: 20px;
  margin-top: 10px;
}

.explore-next__previous-items {
  text-align: center;
  padding: 10px;
  cursor: pointer;
  font-weight: bold;

  .btn.loading {
    opacity: 0.7;
    cursor: wait;
  }
}
</style>
