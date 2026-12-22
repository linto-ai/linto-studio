import { onBeforeUnmount, watch, type Ref, type ShallowRef } from "vue"
import type RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js"
import type { Region } from "wavesurfer.js/dist/plugins/regions.esm.js"
import { useCore } from "@linto-ai/transcript-ui-core"
import type { SearchMatch } from "@linto-ai/transcript-ui-core"

const CURRENT_PART = "search-marker-current"

/**
 * One marker on the waveform per search match (search plugin), the current
 * one stands out. Markers are zero-length regions, styled through the
 * `search-marker` parts in base.css. Shown only while the search field is
 * on screen; does nothing without the search plugin.
 *
 * Markers are kept by match id and only the difference is applied: removing
 * a wavesurfer region costs a pass over every subscription of the plugin, so
 * rebuilding hundreds of them on each step would stall the page.
 */
export function useSearchMarkers(
  regions: Readonly<ShallowRef<RegionsPlugin | null>>,
  isReady: Readonly<Ref<boolean>>,
): void {
  const core = useCore()
  const search = core.search
  if (!search) return

  let markers = new Map<string, Region>()
  let currentId: string | null = null

  function sync(): void {
    const plugin = regions.value
    const shown = plugin && isReady.value && search!.isVisible.value
    const wanted = shown ? search!.matches.value : []
    const next = new Map<string, Region>()
    for (const match of wanted) {
      if (match.time === null) continue
      const marker = markers.get(match.id) ?? addMarker(plugin!, match)
      if (marker.start !== match.time) {
        marker.setOptions({ start: match.time, end: match.time })
      }
      next.set(match.id, marker)
    }
    for (const [id, marker] of markers) if (!next.has(id)) marker.remove()
    markers = next
    markCurrent()
  }

  function markCurrent(): void {
    const id = search!.currentMatch.value?.id ?? null
    if (currentId !== null) {
      markers.get(currentId)?.element?.part.remove(CURRENT_PART)
    }
    if (id !== null) markers.get(id)?.element?.part.add(CURRENT_PART)
    currentId = id
  }

  // A new regions plugin comes with a new player (another source): the old
  // markers went with the old one.
  function reset(): void {
    markers = new Map()
    currentId = null
    sync()
  }

  watch(regions, reset)
  watch([isReady, search.matches, search.isVisible], sync, { immediate: true })
  watch(search.currentMatch, markCurrent)

  onBeforeUnmount(() => {
    for (const marker of markers.values()) marker.remove()
    markers = new Map()
  })
}

function addMarker(plugin: RegionsPlugin, match: SearchMatch): Region {
  const marker = plugin.addRegion({
    start: match.time!,
    drag: false,
    resize: false,
  })
  marker.element?.part.add("search-marker")
  return marker
}
