/** Removes then adds ranges in a named highlight of CSS.highlights (CSS
 *  Custom Highlight API). The registry is per document, shared by every
 *  editor on the page: each adds and removes its own ranges in the shared
 *  Highlight rather than replacing it, so two editors never wipe each
 *  other's. Does nothing where the API is missing. */
export function updateHighlight(
  name: string,
  { remove = [], add = [] }: { remove?: readonly Range[]; add?: readonly Range[] },
): void {
  if (typeof CSS === "undefined" || !("highlights" in CSS)) return
  let highlight = CSS.highlights.get(name)
  if (!highlight) {
    highlight = new Highlight()
    CSS.highlights.set(name, highlight)
  }
  for (const range of remove) highlight.delete(range)
  for (const range of add) highlight.add(range)
  if (highlight.size === 0) CSS.highlights.delete(name)
}
