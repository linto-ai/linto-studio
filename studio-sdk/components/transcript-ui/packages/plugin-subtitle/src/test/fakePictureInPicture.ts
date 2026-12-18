// Test doubles for the Document Picture-in-Picture API, installed as a fake
// global `window` (bun has no DOM).

/** Stands in for the picture-in-picture Window. close() does not fire
 *  pagehide, so tests see what the code under test does on its own;
 *  closeByUser() is the user closing it, pagehide included. */
export class FakePipWindow extends EventTarget {
  closed = false

  close(): void {
    this.closed = true
  }

  closeByUser(): void {
    this.closed = true
    this.dispatchEvent(new Event("pagehide"))
  }
}

export class FakeDocumentPictureInPicture {
  requests = 0
  refuse = false
  readonly opened: FakePipWindow[] = []

  async requestWindow(): Promise<Window> {
    this.requests++
    if (this.refuse) throw new Error("NotAllowedError")
    const opened = new FakePipWindow()
    this.opened.push(opened)
    return opened as unknown as Window
  }
}

export interface FakeBrowser {
  pictureInPicture: FakeDocumentPictureInPicture
  window: {
    documentPictureInPicture?: FakeDocumentPictureInPicture
    top?: unknown
    screen: { availWidth: number }
  }
}

const globals = globalThis as { window?: unknown }

export function installFakeBrowser(): FakeBrowser {
  const pictureInPicture = new FakeDocumentPictureInPicture()
  const fakeWindow: FakeBrowser["window"] = {
    documentPictureInPicture: pictureInPicture,
    screen: { availWidth: 1920 },
  }
  fakeWindow.top = fakeWindow
  globals.window = fakeWindow
  return { pictureInPicture, window: fakeWindow }
}

export function removeFakeBrowser(): void {
  delete globals.window
}
