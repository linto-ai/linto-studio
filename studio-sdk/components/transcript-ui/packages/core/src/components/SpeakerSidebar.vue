<script setup lang="ts">
import { SpeakerIndicator, SwitchToggle, EditableText, SelectableListItem, EditorIcon, RangeSlider, SpeakerMenu } from "@linto-ai/transcript-ui-ui"
import { computed, ref, useId } from "vue"
import ChannelSelector from "./ChannelSelector.vue"
import SearchPanel from "./search/SearchPanel.vue"
import TranslationSelector from "./TranslationSelector.vue"
import MergeDialog from "./molecules/MergeDialog.vue"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import { useCore } from "../core"
import { useIsMobile } from "../composables/useIsMobile"
import { renameSpeaker } from "../core/helpers"
import { computeSpeakerDisplayName } from "../utils"
import type { Speaker } from "../types/editor"
import type { LLMServiceGenerationStatus, TranslationInfo } from "../core"

const props = withDefaults(
  defineProps<{
    speakers: Speaker[]
    channels: { id: string; name: string }[]
    selectedChannelId: string
    translations: TranslationInfo[]
    selectedTranslationId: string
    /** The transcription tab is the one shown: its sections (search,
     *  speakers) apply. */
    showTranscriptionSections?: boolean
    showThemeToggle?: boolean
  }>(),
  { showTranscriptionSections: true, showThemeToggle: true },
)

defineEmits<{
  "update:selectedChannelId": [id: string]
  "update:selectedTranslationId": [id: string]
}>()

const core = useCore()
const { t } = useI18n()
const { isMobile } = useIsMobile()

// Desktop only: the drawer covers the text on a phone, where the matches
// would be out of sight.
const isSearchShown = computed(
  () => !!core.search && props.showTranscriptionSections && !isMobile.value,
)

// While a query is typed the search takes the whole sidebar: its results
// replace the other sections rather than push them down.
const isSearching = computed(
  () => isSearchShown.value && core.search!.query.value.trim() !== "",
)

const canEditSpeakers = computed(
  () => core.capabilities.value.speakers === "edit",
)

const ttsReady = computed(() => core.live?.ttsReady.value ?? false)
const ttsHint = computed(() =>
  ttsReady.value
    ? t("voicePlayback.description")
    : t("voicePlayback.unavailable"),
)

function onToggleTts(value: boolean): void {
  if (!core.live || !ttsReady.value) return
  if (value) core.live.enableTTS()
  else core.live.disableTTS()
}

// The switch is a bare checkbox with no built-in name, so the visible text
// has to be a real <label> pointing at it.
const partialsToggleId = useId()
const subtitleToggleId = useId()
const darkThemeToggleId = useId()

function onToggleDarkTheme(value: boolean): void {
  core.theme.value = value ? "dark" : "light"
}

function onTogglePartials(value: boolean): void {
  if (!core.live) return
  if (value) core.live.showPartials()
  else core.live.hidePartials()
}

const mergeOpen = ref(false)
const mergeFromId = ref<string | null>(null)

function onRename(speakerId: string, newName: string): void {
  // Through the plugin when present (server round-trip, applied at the
  // broadcast); direct store helper otherwise (plugin-less embeds).
  if (core.transcriptionEditor) {
    core.transcriptionEditor.renameSpeaker(speakerId, newName)
  } else {
    renameSpeaker(core, speakerId, newName)
  }
}

function onOpenMerge(speakerId: string): void {
  mergeFromId.value = speakerId
  mergeOpen.value = true
}

// ── History (LLM service generations + versions) ──────────────────────

const activeService = computed(() => core.llmServices?.active.value ?? null)

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "short",
})

const generations = computed(() => {
  const list = activeService.value?.generations.value ?? []
  return [...list].sort((a, b) => b.createdAt - a.createdAt)
})

const versions = computed(() => {
  const list = activeService.value?.versions.value ?? []
  return [...list].sort((a, b) => b.versionNumber - a.versionNumber)
})

const currentGenerationId = computed(
  () => activeService.value?.currentGenerationId.value ?? null,
)
const activeVersionNumber = computed(
  () => activeService.value?.activeVersionNumber.value ?? null,
)
const serviceBusy = computed(() => activeService.value?.busy.value ?? false)

function statusIconName(status: LLMServiceGenerationStatus): string {
  if (status === "completed") return "check"
  if (status === "error") return "x"
  return "spinner"
}

function statusLabel(status: LLMServiceGenerationStatus): string {
  if (status === "completed") return t("sidebar.statusCompleted")
  if (status === "error") return t("sidebar.statusError")
  if (status === "processing") return t("sidebar.statusProcessing")
  return t("sidebar.statusQueued")
}

function onSelectGeneration(generationId: string): void {
  if (serviceBusy.value) return
  if (generationId === currentGenerationId.value) return
  const service = activeService.value
  if (!service) return
  core.emit("llmService:selectGeneration", { id: service.id, generationId })
}

function onSelectVersion(versionNumber: number): void {
  if (serviceBusy.value) return
  if (versionNumber === activeVersionNumber.value) return
  const service = activeService.value
  if (!service) return
  core.emit("llmService:selectVersion", { id: service.id, versionNumber })
}
</script>

<template>
  <aside
    class="speaker-sidebar"
    :class="{ 'speaker-sidebar--searching': isSearching }">
    <SearchPanel
      v-if="isSearchShown"
      class="sidebar-section sidebar-section--search"
      :search="core.search!" />
    <section
      v-if="channels.length > 1"
      class="sidebar-section sidebar-section--selector">
      <h2 class="sidebar-title">{{ t("sidebar.channel") }}</h2>
      <ChannelSelector
        :channels="channels"
        :selected-channel-id="selectedChannelId"
        @update:selected-channel-id="
          $emit('update:selectedChannelId', $event)
        " />
    </section>
    <section
      v-if="translations.length > 1"
      class="sidebar-section sidebar-section--selector">
      <h2 class="sidebar-title">{{ t("sidebar.translation") }}</h2>
      <TranslationSelector
        :translations="translations"
        :selected-translation-id="selectedTranslationId"
        @update:selected-translation-id="
          $emit('update:selectedTranslationId', $event)
        " />
    </section>
    <!-- Scoped to live sessions for now: the font size is a core setting, but
         it is only offered where it was asked for. The reading size comes
         first — it stays meaningful the day this section shows outside a live
         session, where the partials toggle would not. -->
    <section v-if="core.live" class="sidebar-section">
      <h2 class="sidebar-title">{{ t("sidebar.transcription") }}</h2>
      <RangeSlider
        v-model="core.transcriptFontSize.value"
        :label="t('transcription.fontSize')"
        :min="14"
        :max="28"
        :step="2" />
      <div class="subtitle-toggle">
        <label class="subtitle-toggle-label" :for="partialsToggleId">
          {{ t("live.showPartials") }}
        </label>
        <SwitchToggle
          :id="partialsToggleId"
          :model-value="core.live.partialsVisible.value"
          @update:model-value="onTogglePartials" />
      </div>
    </section>
    <!-- Subtitles are a desktop surface: Layout only mounts the banner above
         the breakpoint. Its settings and the fullscreen view live in the
         banner's own title bar. On a phone the whole section is inert and the
         fullscreen view is opened by the host. -->
    <section v-if="core.subtitle && !isMobile" class="sidebar-section">
      <h2 class="sidebar-title">{{ t("sidebar.subtitle") }}</h2>
      <div class="subtitle-toggle">
        <label class="subtitle-toggle-label" :for="subtitleToggleId">
          {{ t("subtitle.show") }}
        </label>
        <SwitchToggle
          :id="subtitleToggleId"
          :model-value="core.subtitle.isVisible.value"
          @update:model-value="core.subtitle?.setVisible($event)" />
      </div>
    </section>
    <section v-if="core.live && core.live.ttsAvailable" class="sidebar-section">
      <h2 class="sidebar-title">{{ t("sidebar.voicePlayback") }}</h2>
      <div class="subtitle-toggle">
        <span class="subtitle-toggle-label">{{
          t("voicePlayback.enable")
        }}</span>
        <SwitchToggle
          :model-value="core.live.ttsEnabled.value"
          :disabled="!ttsReady"
          @update:model-value="onToggleTts" />
      </div>
      <p
        class="voice-playback-hint"
        :class="{ 'voice-playback-hint--warning': !ttsReady }">
        {{ ttsHint }}
      </p>
    </section>
    <section
      v-if="activeService && generations.length"
      class="sidebar-section"
      :class="{ 'sidebar-section--busy': serviceBusy }">
      <h2 class="sidebar-title">{{ t("sidebar.history") }}</h2>
      <ul class="history-list">
        <li
          v-for="gen in generations"
          :key="gen.generationId"
          class="history-generation"
          :class="{
            'history-generation--current':
              gen.generationId === currentGenerationId,
          }">
          <SelectableListItem
            :current="gen.generationId === currentGenerationId"
            :disabled="serviceBusy"
            @select="onSelectGeneration(gen.generationId)">
            <template #leading>
              <EditorIcon
                :name="statusIconName(gen.status)"
                :spin="gen.status === 'processing' || gen.status === 'queued'"
                :size="14"
                :class="`history-generation__status--${gen.status}`" />
            </template>
            <time :datetime="new Date(gen.createdAt).toISOString()">
              {{ dateFormat.format(gen.createdAt) }}
            </time>
            <template #trailing>{{ statusLabel(gen.status) }}</template>
          </SelectableListItem>
          <ul
            v-if="gen.generationId === currentGenerationId && versions.length"
            class="history-version-list">
            <li v-for="v in versions" :key="v.versionNumber">
              <SelectableListItem
                size="sm"
                :current="v.versionNumber === activeVersionNumber"
                :disabled="serviceBusy"
                @select="onSelectVersion(v.versionNumber)">
                v{{ v.versionNumber }}
                <template #trailing>
                  <time :datetime="new Date(v.createdAt).toISOString()">
                    {{ dateFormat.format(v.createdAt) }}
                  </time>
                </template>
              </SelectableListItem>
            </li>
          </ul>
        </li>
      </ul>
    </section>
    <section
      v-if="showTranscriptionSections && speakers.length"
      class="sidebar-section">
      <h2 class="sidebar-title">{{ t("sidebar.speakers") }}</h2>
      <ul class="speaker-list">
        <li v-for="speaker in speakers" :key="speaker.id" class="speaker-item">
          <SpeakerIndicator :color="speaker.color" />
          <!-- A placeholder starts empty, its label only hinted: confirming
               without typing must not store "Intervenant 2" as a real name. -->
          <EditableText
            class="speaker-name"
            :model-value="speaker.defined === false ? '' : speaker.name"
            :placeholder="computeSpeakerDisplayName(speaker, t)"
            :disabled="!canEditSpeakers"
            :aria-label="t('sidebar.renameSpeaker')"
            @commit="onRename(speaker.id, $event)" />
          <SpeakerMenu
            v-if="canEditSpeakers && speakers.length > 1"
            :speaker-name="speaker.name"
            @merge="onOpenMerge(speaker.id)" />
        </li>
      </ul>
    </section>
    <!-- Its own section, and never gated: the theme belongs to the reader,
         not to a plugin or to a live session. -->
    <section v-if="showThemeToggle" class="sidebar-section">
      <h2 class="sidebar-title">{{ t("sidebar.appearance") }}</h2>
      <div class="subtitle-toggle">
        <label class="subtitle-toggle-label" :for="darkThemeToggleId">
          {{ t("theme.highContrast") }}
        </label>
        <SwitchToggle
          :id="darkThemeToggleId"
          :model-value="core.theme.value === 'dark'"
          @update:model-value="onToggleDarkTheme" />
      </div>
    </section>
    <MergeDialog
      v-if="canEditSpeakers"
      v-model:open="mergeOpen"
      :from-speaker-id="mergeFromId" />
  </aside>
</template>

<style scoped>
.speaker-sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg);
  border-left: 1px solid var(--color-border);
  background-color: var(--color-surface);
  overflow-y: auto;
}

.sidebar-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.sidebar-title {
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* The other sections stay mounted (their state survives the search) but
   leave the sidebar to the results, which then fill its height. */
.speaker-sidebar--searching > .sidebar-section:not(.sidebar-section--search) {
  display: none;
}

.speaker-sidebar--searching > .sidebar-section--search {
  flex: 1;
  min-height: 0;
}

.speaker-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
}

.speaker-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  border-radius: var(--radius-md);
  transition: background-color var(--transition-duration);
}

.speaker-item:hover {
  background-color: var(--color-surface-hover);
}

.speaker-name {
  flex: 1;
  font-size: var(--font-size-sm);
  font-weight: 500;
  color: var(--color-text-primary);
}

.subtitle-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--spacing-sm);
  border-radius: var(--radius-md);
}

.subtitle-toggle-label {
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

label.subtitle-toggle-label {
  cursor: pointer;
}

.voice-playback-hint {
  padding: 0 var(--spacing-sm);
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.voice-playback-hint--warning {
  color: var(--color-danger);
}

/* ── History (LLM generations + versions) ──────────────────────────── */

.sidebar-section--busy {
  opacity: 0.6;
  pointer-events: none;
}

.history-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  margin: 0;
  padding: 0;
}

.history-generation {
  display: flex;
  flex-direction: column;
}

.history-generation__status--completed {
  color: var(--color-success);
}

.history-generation__status--error {
  color: var(--color-danger, #d33);
}

.history-generation__status--processing,
.history-generation__status--queued {
  color: var(--color-primary);
}

.history-version-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: var(--spacing-xs) 0 0 var(--spacing-md);
  padding: 0;
  border-left: 1px solid var(--color-border);
}

/* Nudge nested version rows off the connecting border line. */
.history-version-list :deep(.selectable-list-item) {
  margin-left: var(--spacing-xs);
}

@media (max-width: 767px) {
  .speaker-sidebar {
    border-left: none;
  }

  .sidebar-section--selector {
    display: none;
  }
}
</style>
