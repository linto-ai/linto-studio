import { utils } from "@linto-ai/transcript-ui-core"
import type { Turn } from "@linto-ai/transcript-ui-core"
import { normalizeForSearch, type NormalizedText } from "./normalizeForSearch"

/** A turn's text, ready to be searched: as rendered (the excerpts are cut
 *  from it) and folded (the query is looked up in it). */
export interface SearchableText {
  plain: string
  folded: NormalizedText
}

export function computeSearchableText(turn: Turn): SearchableText {
  const plain = utils.computeTurnPlainText(turn)
  return { plain, folded: normalizeForSearch(plain) }
}
