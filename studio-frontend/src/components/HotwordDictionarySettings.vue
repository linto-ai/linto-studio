<template>
  <section
    class="hotword-dictionary-settings flex col gap-medium"
    aria-labelledby="hotword-dictionary-settings-title">
    <SectionHeading
      level="h2"
      titleId="hotword-dictionary-settings-title"
      :title="$t('hotword_dictionaries.title')"
      :subtitle="$t('hotword_dictionaries.description')" />

    <Loading v-if="loading" block />
    <HotwordDictionaries
      v-else
      ref="dictionaries"
      v-model="openDictionaryId"
      class="hotword-dictionary-settings__dictionaries"
      :dictionaries="dictionaries"
      :nameError.sync="nameError"
      :isSavingName="isSavingName"
      @create="createDictionary"
      @rename="renameDictionary"
      @set-favorite="setFavorite"
      @delete="deletingDictionaryId = $event"
      @add-words="addWords"
      @remove-word="removeWord" />

    <Modal
      :value="!!deletingDictionary"
      :title="$t('hotword_dictionaries.delete_title')"
      withActionDelete
      :withActionApply="false"
      :textActionDelete="$t('modal.delete')"
      @input="deletingDictionaryId = null"
      @delete="deleteDictionary(deletingDictionaryId)">
      <p v-if="deletingDictionary">
        {{
          $t("hotword_dictionaries.delete_confirm", {
            name: deletingDictionary.name,
          })
        }}
      </p>
    </Modal>
  </section>
</template>

<script>
import { createOrganizationStoreAccessor } from "@/store/org/createOrganizationStoreAccessor.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"
import HotwordDictionaries from "@/components/HotwordDictionaries.vue"
import Modal from "@/components/molecules/Modal.vue"
import SectionHeading from "@/components/molecules/SectionHeading.vue"

const CONFLICT_STATUS = 409

// Hotword dictionaries of an organization, edited. It does the requests
// HotwordDictionaries asks for. Fills the height its parent gives.
export default {
  name: "HotwordDictionarySettings",
  components: { HotwordDictionaries, Modal, SectionHeading },
  props: {
    organizationId: { type: String, required: true },
  },
  data() {
    return {
      loading: true,
      openDictionaryId: null,
      deletingDictionaryId: null,
      isSavingName: false,
      nameError: null,
    }
  },
  computed: {
    // The organization of the prop, shown by the settings modal
    org() {
      return createOrganizationStoreAccessor(this.$store, this.organizationId)
    },
    ...mapOrgGetters({
      dictionaries: { name: "hotwords/dictionaries", fallback: [] },
    }),
    deletingDictionary() {
      return this.dictionaries.find(
        ({ _id }) => _id === this.deletingDictionaryId,
      )
    },
  },
  mounted() {
    this.fetchDictionaries()
  },
  methods: {
    ...mapOrgActions({
      reload: "hotwords/reload",
      sendCreation: "hotwords/create",
      sendName: "hotwords/rename",
      sendFavorite: "hotwords/setFavorite",
      sendDeletion: "hotwords/remove",
      sendAddedWords: "hotwords/addWords",
      sendRemovedWords: "hotwords/removeWords",
    }),
    notify(message, type) {
      this.$store.dispatch("system/addNotification", { message, type })
    },
    async fetchDictionaries() {
      try {
        await this.reload()
      } catch (error) {
        console.error("cannot load the hotword dictionaries", error)
        this.notify(this.$t("hotword_dictionaries.load_error"), "error")
      } finally {
        this.loading = false
      }
    },
    async createDictionary(name) {
      const previousId = this.openDictionaryId
      const res = await this.saveName(() => this.sendCreation(name))
      // Unless another dictionary was opened meanwhile
      if (res.status === "success" && this.openDictionaryId === previousId) {
        this.openDictionaryId = res.data._id
      }
    },
    async renameDictionary({ id, name }) {
      await this.saveName(() => this.sendName({ id, name }))
    },
    async saveName(send) {
      this.isSavingName = true
      this.nameError = null
      const res = await send()
      this.isSavingName = false
      if (res.status === "success") {
        this.notify(this.$t("hotword_dictionaries.save_success"), "success")
      } else if (res.error?.response?.status === CONFLICT_STATUS) {
        this.nameError = this.$t("hotword_dictionaries.name_taken")
      } else {
        this.notifySaveError()
      }
      return res
    },
    async setFavorite({ id, favorite }) {
      const res = await this.sendFavorite({ id, favorite })
      if (res.status !== "success") this.notifySaveError()
    },
    async addWords({ id, words }) {
      const res = await this.sendAddedWords({ id, words })
      if (res.status !== "success") this.notifySaveError()
    },
    async removeWord({ id, word }) {
      const res = await this.sendRemovedWords({ id, words: [word] })
      if (res.status !== "success") this.notifySaveError()
    },
    notifySaveError() {
      this.notify(this.$t("hotword_dictionaries.save_error"), "error")
    },
    async deleteDictionary(id) {
      const res = await this.sendDeletion(id)
      if (res.status === "success") {
        this.notify(this.$t("hotword_dictionaries.delete_success"), "success")
        await this.$nextTick()
        this.$refs.dictionaries?.focusOpenDictionary()
      } else {
        this.notify(this.$t("hotword_dictionaries.delete_error"), "error")
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.hotword-dictionary-settings {
  height: 100%;
  padding: 0;
}

.hotword-dictionary-settings__dictionaries {
  min-height: 0;
  border: 1px solid var(--neutral-20);
  border-radius: var(--border-radius-sm);
}
</style>
