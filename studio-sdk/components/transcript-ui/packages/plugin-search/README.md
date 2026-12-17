# @linto-ai/transcript-ui-plugin-search

Part of [**@linto-ai/transcript-ui**](https://www.npmjs.com/package/@linto-ai/transcript-ui) — see there for the full package list and quick start.

Text search in the displayed track, case and accent insensitive ("evenement" finds "Événement"). The core renders it once the plugin is installed:

- a search field, the match count and the results list at the top of the sidebar — transcription tab, desktop width only;
- the matches highlighted in the text (CSS Custom Highlight API: the turns are left untouched), the current one underlined;
- with the audio plugin, a marker per match on the waveform.

Enter goes to the next match, Shift+Enter to the previous one, Escape empties the field. Selecting a match scrolls to it and cues the audio there, paused. The browser's own Ctrl+F is left alone.

## Usage

```ts
import { createSearchPlugin } from "@linto-ai/transcript-ui-plugin-search"

core.use(createSearchPlugin())

// Open with a query, e.g. carried over from a search made elsewhere: its
// first match is revealed once the track content is loaded.
core.use(createSearchPlugin({ query: "budget" }))
```

Install it in the same tick as `setDocument`, like the other plugins: the core reads `core.search` when its layout mounts.

The state is exposed as `core.search` (`SearchPluginApi`): `query`, `matches`, `currentMatch`, `setQuery()`, `next()`, `previous()`, `select()`, `clear()`. A list stops at 999 matches (`isTruncated`).
