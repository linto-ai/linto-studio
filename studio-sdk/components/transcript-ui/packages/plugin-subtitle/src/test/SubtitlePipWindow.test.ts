import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test"
import { SubtitlePipWindow } from "../SubtitlePipWindow"
import { FakePipWindow, installFakeBrowser, removeFakeBrowser, type FakeBrowser } from "./fakePictureInPicture"

const SIZE = { width: 640, height: 96 }

let browser: FakeBrowser

beforeEach(() => {
  browser = installFakeBrowser()
})

afterEach(() => {
  removeFakeBrowser()
})

function openedWindow(pip: SubtitlePipWindow): FakePipWindow {
  return pip.window.value as unknown as FakePipWindow
}

describe("SubtitlePipWindow", () => {
  it("is supported only when the browser offers the API", () => {
    expect(SubtitlePipWindow.isSupported()).toBe(true)
    browser.window.documentPictureInPicture = undefined
    expect(SubtitlePipWindow.isSupported()).toBe(false)
  })

  it("is not supported inside an iframe", () => {
    browser.window.top = {}
    expect(SubtitlePipWindow.isSupported()).toBe(false)
  })

  it("exposes the window once opened", async () => {
    const pip = new SubtitlePipWindow()
    expect(pip.window.value).toBeNull()

    await pip.open(SIZE)

    expect(pip.window.value).toBeInstanceOf(FakePipWindow)
  })

  it("does not request a second window while one is open", async () => {
    const pip = new SubtitlePipWindow()
    await pip.open(SIZE)
    await pip.open(SIZE)

    expect(browser.pictureInPicture.requests).toBe(1)
  })

  it("does not request a second window while the first is pending", async () => {
    const pip = new SubtitlePipWindow()
    const first = pip.open(SIZE)
    const second = pip.open(SIZE)
    await Promise.all([first, second])

    expect(browser.pictureInPicture.requests).toBe(1)
  })

  it("forgets the window when the user closes it", async () => {
    const pip = new SubtitlePipWindow()
    await pip.open(SIZE)

    openedWindow(pip).closeByUser()

    expect(pip.window.value).toBeNull()
  })

  it("closes the window and forgets it without waiting for pagehide", async () => {
    const pip = new SubtitlePipWindow()
    await pip.open(SIZE)
    const opened = openedWindow(pip)

    pip.close()

    expect(opened.closed).toBe(true)
    expect(pip.window.value).toBeNull()
  })

  it("ignores the pagehide of a window it no longer holds", async () => {
    const pip = new SubtitlePipWindow()
    await pip.open(SIZE)
    const first = openedWindow(pip)
    pip.close()
    await pip.open(SIZE)
    const second = openedWindow(pip)

    first.dispatchEvent(new Event("pagehide"))

    expect(pip.window.value).toBe(second as unknown as Window)
  })

  it("closes, rather than keeps, a window closed while it was pending", async () => {
    const pip = new SubtitlePipWindow()
    const opening = pip.open(SIZE)

    pip.close()
    await opening

    expect(pip.window.value).toBeNull()
    expect(browser.pictureInPicture.opened[0]?.closed).toBe(true)
  })

  it("stays closed, without throwing, when the browser refuses", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    browser.pictureInPicture.refuse = true
    const pip = new SubtitlePipWindow()

    await pip.open(SIZE)

    expect(pip.window.value).toBeNull()
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it("can open again after a refusal", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {})
    browser.pictureInPicture.refuse = true
    const pip = new SubtitlePipWindow()
    await pip.open(SIZE)
    browser.pictureInPicture.refuse = false

    await pip.open(SIZE)

    expect(pip.window.value).not.toBeNull()
    consoleError.mockRestore()
  })

  it("does nothing when closed while nothing is open", () => {
    const pip = new SubtitlePipWindow()
    expect(() => pip.close()).not.toThrow()
  })
})
