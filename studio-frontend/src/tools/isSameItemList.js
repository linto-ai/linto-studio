/**
 * Whether two lists hold the same items in the same order, compared by their
 * id. A parent often rebuilds its list on every change: a new
 * array of equal items is still the same list.
 *
 * @param {Array<{id?: *}>} items
 * @param {Array<{id?: *}>} otherItems
 * @returns {boolean}
 */
export function isSameItemList(items, otherItems) {
  if (!Array.isArray(items) || !Array.isArray(otherItems)) return false
  if (items.length !== otherItems.length) return false
  return items.every((item, index) => item?.id === otherItems[index]?.id)
}
