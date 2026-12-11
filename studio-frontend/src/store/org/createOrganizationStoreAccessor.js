import { computeOrganizationStoreType } from "../../tools/store/computeOrganizationStoreType.js"

// Reads and drives one organization's module without Vue (router, services,
// store, mixin). Every read touches store.state.org[organizationId] first:
// store.getters is not reactive to a module registered later, the state is.
export function createOrganizationStoreAccessor(store, organizationId) {
  function readModuleState() {
    return store.state.org?.[organizationId]
  }

  function type(name) {
    return computeOrganizationStoreType(organizationId, name)
  }

  function isRegistered() {
    return readModuleState() !== undefined
  }

  function isReady() {
    return isRegistered() && Boolean(store.getters[type("isLoaded")])
  }

  function get(name, fallback) {
    if (!isRegistered()) return fallback
    // null too: a getter of a module still loading (organization) reads null
    return store.getters[type(name)] ?? fallback
  }

  // subPath walks the module state: "members/list" → state.members.list
  function state(subPath) {
    const moduleState = readModuleState()
    if (!subPath) return moduleState
    return subPath.split("/").reduce((value, key) => value?.[key], moduleState)
  }

  function dispatch(name, payload) {
    if (!isRegistered()) {
      return Promise.reject(
        new Error(`Organization module "${organizationId}" is not registered`),
      )
    }
    return store.dispatch(type(name), payload)
  }

  function commit(name, payload) {
    if (!isRegistered()) {
      console.error(
        `Commit "${name}" ignored: organization module "${organizationId}" is not registered`,
      )
      return
    }
    store.commit(type(name), payload)
  }

  return {
    organizationId,
    isRegistered,
    isReady,
    get,
    state,
    dispatch,
    commit,
  }
}
