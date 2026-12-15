<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from "vue"
import { useCore } from "@linto-ai/transcript-ui-core"
import { useI18n } from "@linto-ai/transcript-ui-i18n"
import SubtitleStage from "./SubtitleStage.vue"

// rem stays the browser's 16px, as in the page: the copied base rule
// (`:host { font-size }`, now on :root) would make it 18px here.
const PIP_DOCUMENT_STYLES =
  ":root { font-size: 100%; } body { margin: 0; background-color: var(--color-black); }"

const core = useCore()
const { t, locale } = useI18n()
// Stays where the component is mounted (the web component's shadow root, or
// the page), to find the styles to copy.
const anchorRef = useTemplateRef<HTMLElement>("anchor")
const pipDocument = computed(() => core.subtitle?.detachedWindow.value?.document ?? null)

// The picture-in-picture window is a blank document: none of the page's or
// the shadow root's styles reach it. Copy them over. Design tokens are
// declared on :host, which matches nothing in a document: :root takes its
// place. Scoped rules work as they are, data-v-* attributes follow the
// elements. Done once mounted, when every teleported child has injected its
// styles into the shadow root.
function copyStyles(root: Document | ShadowRoot, target: Document): void {
  for (const node of root.querySelectorAll('style, link[rel="stylesheet"]')) {
    if (node.tagName === "STYLE") {
      const style = target.createElement("style")
      style.textContent = (node.textContent ?? "").replace(/:host\b/g, ":root")
      target.head.append(style)
    } else {
      target.head.append(target.importNode(node, true))
    }
  }
  const base = target.createElement("style")
  base.textContent = PIP_DOCUMENT_STYLES
  target.head.append(base)
}

// The host declares the fonts at document level (a @font-face inside a
// shadow root is not applied), so the shadow root's styles don't bring them.
// Only stylesheets made of @font-face rules alone are copied, not the
// page's whole CSS. Linked, so their relative font URLs keep resolving.
function copyFontStylesheets(target: Document): void {
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.ownerNode instanceof HTMLLinkElement && isFontStylesheet(sheet)) {
      target.head.append(target.importNode(sheet.ownerNode, true))
    }
  }
}

function isFontStylesheet(sheet: CSSStyleSheet): boolean {
  try {
    const rules = Array.from(sheet.cssRules)
    return rules.length > 0 && rules.every((rule) => rule instanceof CSSFontFaceRule)
  } catch {
    // Cross-origin stylesheet: its rules can't be read.
    return false
  }
}

function prepareDocument(source: Node, target: Document): void {
  target.title = t("subtitle.title")
  target.documentElement.lang = locale.value
  const root = source.getRootNode() as Document | ShadowRoot
  // From the page itself, the copy above already includes its fonts.
  if (root !== document) copyFontStylesheets(target)
  copyStyles(root, target)
}

onMounted(() => {
  if (anchorRef.value && pipDocument.value) prepareDocument(anchorRef.value, pipDocument.value)
})
</script>

<template>
  <span ref="anchor" hidden></span>
  <Teleport v-if="pipDocument" :to="pipDocument.body">
    <SubtitleStage class="subtitle-pip" />
  </Teleport>
</template>

<style scoped>
.subtitle-pip {
  height: 100vh;
}
</style>
