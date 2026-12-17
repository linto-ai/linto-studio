export interface TextSpan {
  charStart: number
  charEnd: number
}

interface PlacedTextNode {
  node: Text
  start: number
  end: number
}

/** Character spans of an element's text as DOM Ranges, null for a span the
 *  text does not reach (an edit in flight). Nothing is inserted into the
 *  content: a Range is a read-only view over the existing text nodes.
 *
 *  The spans come in text order, without overlap: the text nodes are
 *  listed once, and a cursor only moves forward through them (a walk per
 *  span would cost spans × nodes on a long turn). */
export function findTextRanges(
  container: Node,
  spans: readonly TextSpan[],
): (Range | null)[] {
  const nodes: PlacedTextNode[] = []
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let offset = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = offset + (node.nodeValue?.length ?? 0)
    nodes.push({ node: node as Text, start: offset, end })
    offset = end
  }

  let first = 0
  return spans.map(({ charStart, charEnd }) => {
    // The node holding the first character of the span…
    while (first < nodes.length && nodes[first]!.end <= charStart) first++
    // …and the one holding its last.
    let last = first
    while (last < nodes.length && nodes[last]!.end < charEnd) last++
    const startNode = nodes[first]
    const endNode = nodes[last]
    if (!startNode || !endNode) return null

    const range = document.createRange()
    range.setStart(startNode.node, charStart - startNode.start)
    range.setEnd(endNode.node, charEnd - endNode.start)
    return range
  })
}
