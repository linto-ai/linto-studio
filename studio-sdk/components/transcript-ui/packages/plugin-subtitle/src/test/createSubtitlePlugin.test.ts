import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createCore } from "@linto-ai/transcript-ui-core"
import type { Core } from "@linto-ai/transcript-ui-core"
import { createSubtitlePlugin } from "../index"
import { installFakeBrowser, removeFakeBrowser, type FakeBrowser } from "./fakePictureInPicture"

let browser: FakeBrowser
let core: Core

beforeEach(() => {
  browser = installFakeBrowser()
  core = createCore()
  core.use(createSubtitlePlugin({ isVisible: true, fontSize: 40 }))
})

afterEach(() => {
  removeFakeBrowser()
})

function detachedWindowClosed(): boolean | undefined {
  return browser.pictureInPicture.opened[0]?.closed
}

describe("createSubtitlePlugin — detached window", () => {
  it("registers the picture-in-picture component", () => {
    expect(core.components.subtitlePip).toBeDefined()
  })

  it("offers detaching when the browser supports it", () => {
    expect(core.subtitle!.canDetach).toBe(true)
  })

  it("opens a screen-wide window, two lines high plus the title bar", async () => {
    let requested: DocumentPictureInPictureOptions | undefined
    const requestWindow = browser.pictureInPicture.requestWindow.bind(browser.pictureInPicture)
    browser.pictureInPicture.requestWindow = (options) => {
      requested = options
      return requestWindow()
    }

    await core.subtitle!.detach()

    expect(requested).toEqual({ width: 1920, height: 96 + 60 })
    expect(core.subtitle!.detachedWindow.value).not.toBeNull()
  })

  it("closes the window on attach", async () => {
    await core.subtitle!.detach()

    core.subtitle!.attach()

    expect(core.subtitle!.detachedWindow.value).toBeNull()
    expect(detachedWindowClosed()).toBe(true)
  })

  it("closes the window when the subtitles are hidden", async () => {
    await core.subtitle!.detach()

    core.subtitle!.setVisible(false)

    expect(core.subtitle!.isVisible.value).toBe(false)
    expect(detachedWindowClosed()).toBe(true)
  })

  it("keeps the window when the subtitles are shown", async () => {
    await core.subtitle!.detach()

    core.subtitle!.setVisible(true)

    expect(core.subtitle!.detachedWindow.value).not.toBeNull()
  })

  it("closes the window when entering fullscreen", async () => {
    await core.subtitle!.detach()

    core.subtitle!.enterFullscreen()

    expect(core.subtitle!.isFullscreen.value).toBe(true)
    expect(core.subtitle!.detachedWindow.value).toBeNull()
    expect(detachedWindowClosed()).toBe(true)
  })

  it("leaves fullscreen when detaching", async () => {
    core.subtitle!.enterFullscreen()

    await core.subtitle!.detach()

    expect(core.subtitle!.isFullscreen.value).toBe(false)
    expect(core.subtitle!.detachedWindow.value).not.toBeNull()
  })

  it("closes the window when the editor is destroyed", async () => {
    await core.subtitle!.detach()

    core.destroy()

    expect(detachedWindowClosed()).toBe(true)
  })
})
