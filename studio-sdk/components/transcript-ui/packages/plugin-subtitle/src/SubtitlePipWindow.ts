import { computed, shallowRef, type ComputedRef } from "vue"

interface PipWindowSize {
  width: number
  height: number
}

/**
 * Owns the Document Picture-in-Picture window the subtitles are detached to.
 * The window is gone as soon as the user closes it, goes back to the tab, or
 * the page reloads: `pagehide` is the one signal for all of them.
 */
export class SubtitlePipWindow {
  private readonly current = shallowRef<Window | null>(null)
  /** Identifies the request awaiting the browser, if any: close() clears it
   *  so the window that request brings back is closed, not kept. */
  private pendingRequest: symbol | null = null

  /** The open window, or null. A computed, not readonly(): readonly() would
   *  wrap the Window in a proxy, which DOM calls reject. */
  readonly window: ComputedRef<Window | null> = computed(() => this.current.value)

  /** The browser only opens one from a top-level page, never in an iframe. */
  static isSupported(): boolean {
    return (
      typeof window !== "undefined" &&
      !!window.documentPictureInPicture &&
      window.top === window
    )
  }

  /** Must be called from a click handler, before any await: the browser
   *  only opens the window during the click's user activation. */
  async open(size: PipWindowSize): Promise<void> {
    const pip = window.documentPictureInPicture
    if (!pip || this.current.value || this.pendingRequest) return
    const request = Symbol("pip-request")
    this.pendingRequest = request
    try {
      const opened = await pip.requestWindow(size)
      if (this.pendingRequest !== request) {
        opened.close()
        return
      }
      opened.addEventListener("pagehide", () => this.forget(opened), { once: true })
      this.current.value = opened
    } catch (error) {
      console.error("Subtitle picture-in-picture window refused:", error)
    } finally {
      if (this.pendingRequest === request) this.pendingRequest = null
    }
  }

  /** Also cancels a request still awaiting the browser. */
  close(): void {
    this.pendingRequest = null
    const opened = this.current.value
    this.current.value = null
    opened?.close()
  }

  private forget(closed: Window): void {
    if (this.current.value === closed) this.current.value = null
  }
}
