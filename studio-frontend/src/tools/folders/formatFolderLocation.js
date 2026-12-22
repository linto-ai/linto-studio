import { buildFolderPath } from "./buildFolderPath.js"

/**
 * Where a folder sits, its ancestors from the top: "Dossiers › Réunions".
 * The folder itself is not part of it; a top-level one gives the top label.
 * @param {{ _id: string, name: string, parentId?: string|null }[]} folders
 * @param {{ parentId?: string|null }} folder
 * @param {string} topLabel - name of the level above every folder
 * @returns {string}
 */
export function formatFolderLocation(folders, folder, topLabel) {
  const ancestors = buildFolderPath(folders, folder.parentId ?? null)
  return [topLabel, ...ancestors.map((ancestor) => ancestor.name)].join(" › ")
}
