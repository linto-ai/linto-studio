/** Scrolls `container` so the range sits at its vertical centre. Returns
 *  false, without scrolling, when the range has no box (not laid out). */
export function centerRangeInContainer(
  container: HTMLElement,
  range: Range,
  behavior: ScrollBehavior,
): boolean {
  const rect = range.getBoundingClientRect()
  if (rect.height === 0 && rect.width === 0) return false
  const containerRect = container.getBoundingClientRect()
  const delta =
    rect.top + rect.height / 2 - (containerRect.top + container.clientHeight / 2)
  container.scrollBy({ top: delta, behavior })
  return true
}
