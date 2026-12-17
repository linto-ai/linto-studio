import type { Core, CorePlugin, SearchPluginApi } from "@linto-ai/transcript-ui-core"
import { TranscriptSearch } from "./TranscriptSearch"

export type { SearchPluginApi }

export interface SearchPluginOptions {
  /** Query to open with, e.g. carried over from a search made elsewhere in
   *  the host. Its first match is revealed once the track content is
   *  loaded. */
  query?: string
}

/**
 * Text search in the displayed track. The plugin holds the state
 * (core.search); the core renders it: the search field and the results at the
 * top of the sidebar (transcription tab, desktop only), the highlighted
 * matches in the transcription panel, and, with the audio plugin, a marker per
 * match on the waveform.
 *
 * Install it in the same tick as setDocument, like the other plugins: the
 * core reads core.search when its layout mounts.
 */
export function createSearchPlugin(options: SearchPluginOptions = {}): CorePlugin {
  return {
    name: "search",

    install(core: Core) {
      const search = new TranscriptSearch(core, options.query ?? "")
      core.search = search

      return () => {
        search.destroy()
        core.search = undefined
      }
    },
  }
}
