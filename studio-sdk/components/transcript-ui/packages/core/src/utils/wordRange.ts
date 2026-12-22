import type { Core } from "../core/types"
import type { Turn } from "../types/editor"
import { parseWordId } from "./turnWords"
import { findTextRange } from "./findTextRange"

/**
 * Locate a word in the rendered DOM as a character Range (see findTextRange)
 * — the anchor of follow-playback scrolling.
 */

/** Resolve the active word id (`turnId#index`) into a DOM Range under `root`
 *  (the editor DOM or any container holding the rendered turns). */
export function activeWordRange(
  root: ParentNode,
  core: Core,
  wordId: string,
): Range | null {
  const parsed = parseWordId(wordId)
  if (!parsed) return null
  const translation = core.activeChannel.value?.activeTranslation.value
  const turn = translation?.turns.value.find((t) => t.id === parsed.turnId)
  if (!turn) return null
  return findWordRange(root, turn, parsed.index)
}

export function findWordRange(
  root: ParentNode,
  turn: Turn,
  index: number,
): Range | null {
  const word = turn.words[index]
  if (!word || word.charStart == null || word.charEnd == null) return null
  return findTextRange(root, turn.id, word.charStart, word.charEnd)
}
