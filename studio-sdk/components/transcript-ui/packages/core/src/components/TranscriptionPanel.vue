<script setup lang="ts">
import { Button } from "@linto-ai/transcript-ui-ui"
import {
  computed,
  useTemplateRef,
  onMounted,
  onBeforeUnmount,
  watch,
  nextTick,
} from "vue"
import { useStickToBottom } from "vue-stick-to-bottom"
import TranscriptionTurn from "./TranscriptionTurn.vue"
import TranscriptionEmpty from "./TranscriptionEmpty.vue"
import SpeechActivityIndicator from "./SpeechActivityIndicator.vue"
import { useCore } from "../core"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import { useFollowPlayback } from "../composables/useFollowPlayback"
import { useSearchHighlights } from "../composables/useSearchHighlights"
import { throttle } from "../utils"
import type { Turn, Speaker } from "../types/editor"
const props = defineProps<{
  turns: Turn[]
  speakers: Map<string, Speaker>
}>()

const { t } = useI18n()
const core = useCore()
const scrollContainerRef = useTemplateRef<HTMLElement>("scrollContainer")

const partialTurn = computed(() => {
  const text = core.live?.partial.value ?? null
  if (text === null) return null
  return {
    id: "__partial__",
    speakerId: null,
    text,
    words: [],
    language:
      core.activeChannel.value?.activeTranslation.value.languages[0] ?? "",
    startTime: undefined,
    endTime: undefined,
  } as Turn
})

const hasLiveUpdate = computed(() => core.live?.hasLiveUpdate.value ?? false)

// Set here rather than on a global stylesheet: the value stays scoped to the
// reading surface, and the partial turn inherits it like any other.
const transcriptFontSize = computed(() => `${core.transcriptFontSize.value}px`)

// With the partial text hidden, the panel would sit perfectly still between
// two finalized turns — nothing left to say the session is still listening.
// The line is kept for the whole session rather than mounted when someone
// speaks: useStickToBottom watches .turns-container, so anything appearing
// and disappearing in there drags the transcript with it (the indicator
// hides in place instead — see SpeechActivityIndicator).
const showSpeechIndicator = computed(
  () => core.live !== undefined && core.live.partialsVisible.value === false,
)
const isSpeechActive = computed(() => core.live?.isSpeechActive.value === true)
const isPlaying = computed(() => core.audio?.isPlaying.value ?? false)

const activeTranslation = computed(
  () => core.activeChannel.value?.activeTranslation.value,
)
const activeChannel = computed(() => core.activeChannel.value)
const isLoadingHistory = computed(
  () => activeChannel.value?.isLoadingHistory.value ?? false,
)
const hasMoreHistory = computed(
  () => activeChannel.value?.hasMoreHistory.value ?? false,
)

// ── Follow playback ────────────────────────────────────────────────────

const { isFollowing, resumeFollow } = useFollowPlayback(scrollContainerRef)

// ── Search matches (search plugin) ─────────────────────────────────────

useSearchHighlights(scrollContainerRef)

// ── Stick to bottom (live only) ────────────────────────────────────────

const { scrollRef, contentRef, isAtBottom, scrollToBottom } = useStickToBottom()

onMounted(() => {
  // Stick-to-bottom is a LIVE feature (follow the incoming feed) — the
  // editor must open at the top, not scrolled to the end.
  if (!core.live) return
  scrollRef.value = scrollContainerRef.value
  contentRef.value =
    scrollContainerRef.value?.querySelector(".turns-container") ?? null
})

const showResumeButton = computed(
  () =>
    (!isFollowing.value && isPlaying.value) ||
    (!isAtBottom.value && hasLiveUpdate.value),
)

function onResumeClick() {
  if (isPlaying.value) {
    resumeFollow()
  } else {
    scrollToBottom()
  }
}

// ── Scroll top detection ────────────────────────────────────────────────

const emitScrollTop = throttle(() => {
  const channel = activeChannel.value
  if (!channel?.hasMoreHistory.value) return
  if (channel.isLoadingHistory.value) return
  if (props.turns.length === 0) return
  const translation = activeTranslation.value
  if (!translation) return
  core.emit("scroll:top", { translationId: translation.id })
}, 500)

function onScrollTop() {
  const el = scrollContainerRef.value
  if (!el) return
  if (el.scrollTop < 100) {
    emitScrollTop()
  }
}

watch(
  () => props.turns,
  (newTurns, oldTurns) => {
    const newLen = newTurns.length
    const oldLen = oldTurns.length
    if (
      newLen > oldLen &&
      !isAtBottom.value &&
      newTurns[0]?.id != oldTurns[0]?.id
    ) {
      const added = newLen - oldLen
      const anchorId = props.turns[added]?.id
      if (!anchorId || !scrollRef.value) return

      nextTick(() => {
        const el = scrollRef.value?.querySelector(
          `[data-turn-id="${anchorId}"]`,
        )
        el?.scrollIntoView({ block: "start", behavior: "instant" })
      })
    }
  },
  { flush: "pre" },
)

onMounted(() => {
  scrollContainerRef.value?.addEventListener("scroll", onScrollTop, {
    passive: true,
  })
})

onBeforeUnmount(() => {
  scrollContainerRef.value?.removeEventListener("scroll", onScrollTop)
})
</script>

<template>
  <article
    class="transcription-panel"
    :style="{ '--transcript-font-size': transcriptFontSize }">
    <div ref="scrollContainer" class="scroll-container">
      <div class="turns-container">
        <div v-if="isLoadingHistory" class="history-loading" role="status">
          <progress />
        </div>
        <div v-if="!hasMoreHistory && turns.length > 0" class="history-start">
          {{ t("transcription.historyStart") }}
        </div>
        <TranscriptionEmpty
          v-if="turns.length === 0 && !isLoadingHistory && !partialTurn"
          class="transcription-empty" />
        <TranscriptionTurn
          v-for="(turn, i) in turns"
          v-memo="[
            turn,
            speakers.get(turn.speakerId ?? ''),
            hasLiveUpdate && !partialTurn && i === turns.length - 1,
            turns[i - 1]?.id,
          ]"
          :data-turn-id="turn.id"
          :key="turn.id"
          :turn="turn"
          :speaker="turn.speakerId ? speakers.get(turn.speakerId) : undefined"
          :live="hasLiveUpdate && !partialTurn && i === turns.length - 1"
          :previous-turn-id="turns[i - 1]?.id" />
        <TranscriptionTurn
          v-if="partialTurn"
          key="__partial__"
          :turn="partialTurn"
          partial />
        <SpeechActivityIndicator
          v-if="showSpeechIndicator"
          :active="isSpeechActive" />
      </div>

      <Transition name="fade-slide">
        <div v-if="showResumeButton" class="resume-scroll-anchor">
          <Button
            size="sm"
            icon="arrow-down"
            class="resume-scroll-btn"
            :aria-label="t('transcription.resumeScroll')"
            @click="onResumeClick">
            {{ t("transcription.resumeScroll") }}
          </Button>
        </div>
      </Transition>
    </div>
  </article>
</template>

<style scoped>
.transcription-panel {
  min-height: 0;
  overflow: hidden;
  background-color: var(--color-surface);
}

.scroll-container {
  height: 100%;
  overflow: auto;
  position: relative;
}

.turns-container {
  max-width: 80ch;
  margin-inline: auto;
  padding: var(--spacing-lg);
}

.turns-container:has(.transcription-empty) {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}

.history-loading {
  text-align: center;
  padding: var(--spacing-md);
}

.history-loading progress {
  width: 120px;
}

.history-start {
  text-align: center;
  padding: var(--spacing-md);
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

/* Resume scroll button — placement lives on this wrapper, never on the
   button itself: Button.vue's `.editor-btn` base rule resets `position` via
   `all: unset` (and, in the webcomponent build, gets re-injected a second
   time after everything else to reach teleported popovers/dialogs — see
   packages/webcomponent/src/index.ts), so any positioning put directly on
   the button is one rebuild away from being silently overridden again. */
.resume-scroll-anchor {
  position: sticky;
  bottom: var(--spacing-lg);
  z-index: var(--z-sticky);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.transcript-ui-root .resume-scroll-btn {
  /* No backdrop-filter: this button is sticky inside the tall scroll
     container, where a backdrop-filter makes WebRender allocate a render
     target spanning the whole scroll height — multi-GB on a long transcript. */
  background: var(--color-surface) !important;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
}

/* Transition */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition:
    opacity 200ms ease,
    translate 200ms ease;
}

.fade-slide-enter-from,
.fade-slide-leave-to {
  opacity: 0;
  translate: 0 8px;
}

@media (prefers-reduced-motion: reduce) {
  .fade-slide-enter-active,
  .fade-slide-leave-active {
    transition: none;
  }
}

@media (max-width: 767px) {
  .turns-container {
    padding: var(--spacing-md);
  }
}
</style>
