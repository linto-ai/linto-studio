// Builds computed properties reading the organization module through `this.org`.
// A map value is a getter name, or { name, fallback } for a value to use while
// the organization module is not there yet.
export function mapOrgGetters(map) {
  return Object.fromEntries(
    Object.entries(map).map(([key, value]) => [key, buildOrgGetter(value)]),
  )
}

function buildOrgGetter(value) {
  const { name, fallback } =
    typeof value === "string" ? { name: value, fallback: undefined } : value
  return function () {
    return this.org.get(name, fallback)
  }
}
