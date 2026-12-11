// State of a store module from its namespace: "org/abc/media/done" →
// rootState.org.abc.media.done. Reading through the root state makes a
// computed react to a module registered later, which store.getters does not.
export function getStoreModuleState(rootState, namespace) {
  return namespace
    .split("/")
    .reduce((state, moduleName) => state?.[moduleName], rootState)
}
