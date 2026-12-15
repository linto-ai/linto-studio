/**
 * The folders as a tree: roots and children sorted by name, each count
 * including the media of its sub-folders. A folder whose parent is not in
 * the list (not visible to the user) shows up as a root.
 * @param {{ _id: string, name: string, parentId?: string|null, conversationCount?: number }[]} folders
 * @returns {object[]} copies of the folders with `children`
 */
export function computeFolderTree(folders) {
  const nodesById = {}
  const roots = []

  for (const folder of folders) {
    nodesById[folder._id] = { ...folder, children: [] }
  }

  for (const folder of folders) {
    const parent = folder.parentId ? nodesById[folder.parentId] : undefined
    if (parent) {
      parent.children.push(nodesById[folder._id])
    } else {
      roots.push(nodesById[folder._id])
    }
  }

  sortByName(roots)
  aggregateCounts(roots)
  return roots
}

function sortByName(nodes) {
  nodes.sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", undefined, {
      sensitivity: "base",
    }),
  )
  for (const node of nodes) sortByName(node.children)
}

// Returns the total count of the nodes, sub-folders included
function aggregateCounts(nodes) {
  let total = 0
  for (const node of nodes) {
    node.conversationCount =
      (node.conversationCount || 0) + aggregateCounts(node.children)
    total += node.conversationCount
  }
  return total
}
