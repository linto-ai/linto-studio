// Builds methods dispatching an action of the organization module through `this.org`.
export function mapOrgActions(map) {
  return Object.fromEntries(
    Object.entries(map).map(([key, name]) => [key, buildOrgAction(name)]),
  )
}

function buildOrgAction(name) {
  return function (payload) {
    return this.org.dispatch(name, payload)
  }
}
