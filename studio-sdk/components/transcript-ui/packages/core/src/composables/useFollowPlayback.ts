import { ref, watch, nextTick, onMounted, onBeforeUnmount, type Ref } from "vue"
import { useCore } from "../core"
import { activeWordRange } from "../utils/wordRange"
import { centerRangeInContainer } from "../utils/centerRangeInContainer"

const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ", // Space
])

export function useFollowPlayback(
  scrollContainer: Readonly<Ref<HTMLElement | null | undefined>>,
) {
  const core = useCore()
  const isFollowing = ref(true)
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches

  function scrollToActive() {
    const container = scrollContainer.value
    if (!container || !isFollowing.value) return

    const behavior: ScrollBehavior = prefersReducedMotion ? "instant" : "smooth"

    // Editor: the active word is located as a character Range (the plain-text
    // doc has no per-word element) — center its rect in the container.
    const wordId = core.audio?.activeWordId.value
    if (wordId) {
      const range = activeWordRange(container, core, wordId)
      if (range && centerRangeInContainer(container, range, behavior)) return
    }

    const turnId = core.audio?.activeTurnId.value
    const target =
      // Non-editor list view still tags the active word this way.
      container.querySelector<HTMLElement>("[data-word-active]") ??
      (turnId
        ? container.querySelector<HTMLElement>(`[data-turn-id="${turnId}"]`)
        : null)
    if (!target) return
    target.scrollIntoView({ behavior, block: "center" })
  }

  // Follow the active word (works with the editor + word timestamps)
  watch(
    () => core.audio?.activeWordId.value,
    (id) => {
      if (id) scrollToActive()
    },
    { flush: "post" },
  )

  // Fallback: at least follow the turn (no editor or no word timestamps)
  watch(
    () => core.audio?.activeTurnId.value,
    (id) => {
      if (id) scrollToActive()
    },
    { flush: "post" },
  )

  // Re-enable follow when playback starts
  watch(
    () => core.audio?.isPlaying.value,
    (playing) => {
      if (playing) isFollowing.value = true
    },
  )

  // Re-enable follow on any seek (widget scrub or click-to-read): the user
  // just told the player where to be, which is exactly what follow means to
  // track — symmetric with the isPlaying re-enable above.
  const stopSeekListener = core.on("audio:seek", () => {
    isFollowing.value = true
    // The active word is recomputed on the next flush — scroll after it, so a
    // seek landing on the already-active word still brings it back into view.
    nextTick(scrollToActive)
  })

  // A search match brought into view is somewhere the reader asked to go,
  // like a manual scroll: following the playback would drag the panel away
  // from it at the next word. Selecting a match also seeks, which turns
  // following back on just before — this listener comes after and wins.
  const stopRevealListener = core.on("search:reveal", () => {
    isFollowing.value = false
  })

  function onManualScroll() {
    isFollowing.value = false
  }

  function checkKeyDownIsScroll(e: KeyboardEvent) {
    if (SCROLL_KEYS.has(e.key)) {
      onManualScroll()
    }
  }

  // wheel/touchstart/keydown are real scroll gestures — a bare pointerdown
  // isn't (clicking a word, a button, anything in the panel triggers it
  // without ever moving the scroll position), so it's deliberately excluded.
  function setupScrollListener(handler: (e: Event) => void) {
    const el = scrollContainer.value
    if (!el) return
    el.addEventListener("wheel", handler, { passive: true })
    el.addEventListener("touchstart", handler, { passive: true })
    el.addEventListener("keydown", checkKeyDownIsScroll)
  }

  function downScrollListener(handler: (e: Event) => void) {
    const el = scrollContainer.value
    if (!el) return
    el.removeEventListener("wheel", handler)
    el.removeEventListener("touchstart", handler)
    el.removeEventListener("keydown", checkKeyDownIsScroll)
  }

  onMounted(() => {
    setupScrollListener(onManualScroll)
  })

  onBeforeUnmount(() => {
    downScrollListener(onManualScroll)
    stopSeekListener()
    stopRevealListener()
  })

  function resumeFollow() {
    isFollowing.value = true
    scrollToActive()
  }

  return { isFollowing, resumeFollow }
}
