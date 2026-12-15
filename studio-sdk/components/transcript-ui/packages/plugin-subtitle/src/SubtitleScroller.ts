import splitPartialSubtitles from "./utils/splitPartialSubtitles"

interface DrawerOptions {
  fontSize?: number
  lineHeight?: number
  color?: string
  font?: string
  paddingInline?: number
}

interface ScrollerState {
  previousText: string
  previousIndexes: number[]
}

export class SubtitleDrawer {
  protected canvas: HTMLCanvasElement
  protected fontSize: number
  protected lineHeight: number
  protected color: string
  protected font: string
  protected paddingInline: number
  protected isResizing = false
  /** Canvas size in CSS pixels: the unit of every draw and measure call. The
   *  bitmap itself is scaled by devicePixelRatio (see resizeBitmap). */
  protected width = 0
  protected height = 0
  private resizeObserver: ResizeObserver

  constructor(
    canvas: HTMLCanvasElement,
    {
      fontSize = 40,
      lineHeight = 50,
      color = "white",
      font = "Arial",
      paddingInline = 100,
    }: DrawerOptions = {},
  ) {
    this.canvas = canvas
    this.fontSize = fontSize
    this.lineHeight = lineHeight
    this.color = color
    this.font = font
    this.paddingInline = paddingInline

    this.resizeBitmap()

    this.resizeObserver = new ResizeObserver(() => {
      this.isResizing = true
      this.resizeBitmap()
      this.onResize()
      this.isResizing = false
    })
    this.resizeObserver.observe(this.canvas)
  }

  dispose(): void {
    this.resizeObserver.disconnect()
  }

  setFontSize(fontSize: number, lineHeight: number): void {
    this.fontSize = fontSize
    this.lineHeight = lineHeight
    this.resetDrawing()
    this.onResize()
  }

  resetDrawing(): void {
    const ctx = this.canvas.getContext("2d")!
    ctx.clearRect(0, 0, this.width, this.height)
  }

  // Sizes the bitmap in device pixels so text stays sharp on high-density
  // screens, then scales the context back so callers keep drawing in CSS
  // pixels. Assigning canvas.width resets the context, hence the transform
  // being set again on every call. The ratio is the canvas's own window's:
  // a detached (picture-in-picture) window may sit on another screen.
  private resizeBitmap(): void {
    const pixelRatio = this.canvas.ownerDocument.defaultView?.devicePixelRatio || 1
    this.width = this.canvas.clientWidth
    this.height = this.canvas.clientHeight
    this.canvas.width = Math.round(this.width * pixelRatio)
    this.canvas.height = Math.round(this.height * pixelRatio)
    this.canvas.getContext("2d")!.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  }

  protected drawText(text: string, x: number, y: number): void {
    const ctx = this.canvas.getContext("2d")!
    ctx.font = `${this.fontSize}px ${this.font}`
    ctx.fillStyle = this.color
    ctx.fillText(text, x + this.paddingInline, y)
  }

  protected drawFirstLine(text: string): void {
    this.drawText(text, 0, this.computeTextBlockTop() + this.fontSize)
  }

  protected drawSecondLine(text: string): void {
    this.drawText(text, 0, this.computeTextBlockTop() + this.fontSize + this.lineHeight)
  }

  // The two lines form a block of 2 × lineHeight, centered vertically. The
  // banner canvas is exactly that tall, so there the block starts at the top.
  private computeTextBlockTop(): number {
    return (this.height - 2 * this.lineHeight) / 2
  }

  protected onResize(): void {
    // Override in subclass
  }
}

export class SubtitleScroller extends SubtitleDrawer {
  private currentState: ScrollerState = { previousText: "", previousIndexes: [] }
  private previousState: ScrollerState = { previousText: "", previousIndexes: [] }

  constructor(canvas: HTMLCanvasElement, options?: DrawerOptions) {
    super(canvas, options)
  }

  resetAll(): void {
    this.currentState = { previousText: "", previousIndexes: [] }
    this.previousState = { previousText: "", previousIndexes: [] }
  }

  protected override onResize(): void {
    const currentText = this.currentState.previousText
    this.resetAll()
    this.currentState = splitPartialSubtitles(
      this.currentState,
      currentText.trim(),
      this.computeIfTextIsTooLong.bind(this),
      this.computeIfTextOverflows.bind(this),
    )
    this.draw()
  }

  newPartial(text: string): void {
    if (this.isResizing) return
    this.currentState = splitPartialSubtitles(
      this.currentState,
      text.trim(),
      this.computeIfTextIsTooLong.bind(this),
      this.computeIfTextOverflows.bind(this),
    )
    this.draw()
  }

  /** Drops the provisional line being built and repaints without it — the
   *  last finalized line stays up. What the canvas showed just before the
   *  partial started, in other words. */
  clearPartial(): void {
    if (this.isResizing) return
    this.currentState = { previousText: "", previousIndexes: [] }
    this.draw()
  }

  newFinal(text: string): void {
    if (this.isResizing) return
    this.currentState = splitPartialSubtitles(
      this.currentState,
      text.trim(),
      this.computeIfTextIsTooLong.bind(this),
      this.computeIfTextOverflows.bind(this),
    )
    this.draw()
    this.resetState()
  }

  private resetState(): void {
    this.previousState = this.currentState
    this.currentState = { previousText: "", previousIndexes: [] }
  }

  private draw(): void {
    this.resetDrawing()
    let firstLine = ""
    let secondLine = ""

    switch (this.currentState.previousIndexes.length) {
      case 0:
        firstLine = this.getLastLineOfState(this.previousState)
        secondLine = this.currentState.previousText
        break
      default:
        firstLine = this.getSecondLastLineOfState(this.currentState)
        secondLine = this.getLastLineOfState(this.currentState)
        break
    }

    this.drawFirstLine(firstLine)
    this.drawSecondLine(secondLine)
  }

  private getLastLineOfState(state: ScrollerState): string {
    if (state.previousIndexes.length === 0) return state.previousText
    const lastIndex = state.previousIndexes[state.previousIndexes.length - 1]!
    return state.previousText.split(" ").slice(lastIndex).join(" ")
  }

  private getSecondLastLineOfState(state: ScrollerState): string {
    if (state.previousIndexes.length === 0) return ""
    const lastIndex = state.previousIndexes[state.previousIndexes.length - 1]!
    let beforeLastIndex = 0
    if (state.previousIndexes.length > 1) {
      beforeLastIndex = state.previousIndexes[state.previousIndexes.length - 2]!
    }
    return state.previousText.split(" ").slice(beforeLastIndex, lastIndex).join(" ")
  }

  private textWidth(text: string): number {
    const ctx = this.canvas.getContext("2d")!
    ctx.font = `${this.fontSize}px ${this.font}`
    return ctx.measureText(text).width
  }

  // Normal cut threshold: keeps both inline margins free.
  private computeIfTextIsTooLong(text: string): boolean {
    return this.textWidth(text) > this.width - 2 * this.paddingInline
  }

  // Overflow threshold: the text is drawn at x = paddingInline, so it reaches the
  // canvas edge once its width exceeds width - paddingInline. Spilling into
  // the inline margin is tolerated; going past this re-cuts an already-shown line.
  private computeIfTextOverflows(text: string): boolean {
    return this.textWidth(text) > this.width - this.paddingInline
  }
}
