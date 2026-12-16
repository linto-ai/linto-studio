// The system category holding an organization's tags, among the categories
// apiGetSystemCategories returns. Matched by name, whatever its case.
export function findTagsCategory(categories) {
  return categories.find((category) => category.name.toLowerCase() === "tags")
}
