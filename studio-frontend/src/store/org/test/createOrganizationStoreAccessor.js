import test from "ava"
import Vue from "vue"
import Vuex from "vuex"
import { createOrganizationStoreAccessor } from "../createOrganizationStoreAccessor.js"

Vue.config.productionTip = false
Vue.config.devtools = false
Vue.use(Vuex)

// Minimal stand-in for createOrganizationModule: same shape (namespaced,
// state as a function, a namespaced sub-module), no API call.
function createFakeOrganizationModule(organizationId) {
  return {
    namespaced: true,
    state: () => ({ organization: null }),
    getters: {
      organization: (state) => state.organization,
      organizationName: (state) => state.organization?.name ?? null,
      isLoaded: (state) => state.organization !== null,
    },
    mutations: {
      setOrganization(state, organization) {
        state.organization = organization
      },
    },
    actions: {
      async loadOrganization({ commit }, name) {
        commit("setOrganization", { _id: organizationId, name })
        return organizationId
      },
    },
    modules: {
      members: {
        namespaced: true,
        state: () => ({ list: [] }),
        getters: {
          list: (state) => state.list,
        },
        mutations: {
          setList(state, list) {
            state.list = list
          },
        },
      },
    },
  }
}

function createStore() {
  return new Vuex.Store({
    modules: {
      org: { namespaced: true, state: () => ({}) },
    },
  })
}

function registerOrganization(store, organizationId) {
  store.registerModule(
    ["org", organizationId],
    createFakeOrganizationModule(organizationId),
  )
}

test("exposes its organizationId", (t) => {
  const accessor = createOrganizationStoreAccessor(createStore(), "org-a")
  t.is(accessor.organizationId, "org-a")
})

test("unregistered: isRegistered and isReady are false", (t) => {
  const accessor = createOrganizationStoreAccessor(createStore(), "org-a")
  t.false(accessor.isRegistered())
  t.false(accessor.isReady())
})

test("unregistered: get returns the fallback", (t) => {
  const accessor = createOrganizationStoreAccessor(createStore(), "org-a")
  const fallback = []
  t.is(accessor.get("members/list", fallback), fallback)
  t.is(accessor.get("organization"), undefined)
})

test("unregistered: state returns undefined", (t) => {
  const accessor = createOrganizationStoreAccessor(createStore(), "org-a")
  t.is(accessor.state(), undefined)
  t.is(accessor.state("members/list"), undefined)
})

test("unregistered: dispatch rejects", async (t) => {
  const accessor = createOrganizationStoreAccessor(createStore(), "org-a")
  const error = await t.throwsAsync(accessor.dispatch("loadOrganization"))
  t.regex(error.message, /org-a/)
})

test.serial("unregistered: commit is ignored and logs an error", (t) => {
  const store = createStore()
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  const errors = []
  const originalError = console.error
  console.error = (...args) => errors.push(args)
  try {
    t.notThrows(() => accessor.commit("setOrganization", { name: "A" }))
  } finally {
    console.error = originalError
  }
  t.is(errors.length, 1)
  t.regex(String(errors[0][0]), /setOrganization/)
  t.regex(String(errors[0][0]), /org-a/)
  t.false(accessor.isRegistered())
})

test("registered: get reads the namespaced getter", (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  t.true(accessor.isRegistered())
  store.commit("org/org-a/members/setList", ["alice"])
  t.deepEqual(accessor.get("members/list", []), ["alice"])
})

test("registered: get with a null getter value returns the fallback", (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  t.is(store.getters["org/org-a/organization"], null)
  t.is(accessor.get("organization", "fallback"), "fallback")
  t.is(accessor.get("organizationName", ""), "")
})

test("isReady turns true once the detail is loaded", async (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  t.true(accessor.isRegistered())
  t.false(accessor.isReady())
  const result = await accessor.dispatch("loadOrganization", "Alpha")
  t.is(result, "org-a")
  t.true(accessor.isReady())
  t.is(accessor.get("organizationName"), "Alpha")
})

test("commit reaches the namespaced mutation", (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  accessor.commit("members/setList", ["bob"])
  t.deepEqual(store.state.org["org-a"].members.list, ["bob"])
})

test("state walks the module state with a subPath", (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  accessor.commit("members/setList", [{ name: "carol" }])
  t.is(accessor.state(), store.state.org["org-a"])
  t.deepEqual(accessor.state("members/list"), [{ name: "carol" }])
  t.is(accessor.state("members/list/0/name"), "carol")
  // a missing segment stops the walk instead of throwing
  t.is(accessor.state("missing/deeper"), undefined)
  t.is(accessor.state("organization/name"), undefined)
})

test("a computed created before registration updates after it", async (t) => {
  const store = createStore()
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  const vm = new Vue({
    computed: {
      registered() {
        return accessor.isRegistered()
      },
      ready() {
        return accessor.isReady()
      },
      organizationName() {
        return accessor.get("organizationName", "none")
      },
      members() {
        return accessor.get("members/list", [])
      },
    },
  })
  // read once so every computed caches its pre-registration value
  t.false(vm.registered)
  t.false(vm.ready)
  t.is(vm.organizationName, "none")
  t.deepEqual(vm.members, [])

  registerOrganization(store, "org-a")
  t.true(vm.registered)
  t.false(vm.ready)

  await accessor.dispatch("loadOrganization", "Alpha")
  accessor.commit("members/setList", ["alice"])
  t.true(vm.ready)
  t.is(vm.organizationName, "Alpha")
  t.deepEqual(vm.members, ["alice"])
  vm.$destroy()
})

test("a watcher fires when the organization registers", async (t) => {
  const store = createStore()
  const accessor = createOrganizationStoreAccessor(store, "org-a")
  const seen = []
  const vm = new Vue({
    computed: {
      registered() {
        return accessor.isRegistered()
      },
    },
    watch: {
      registered(value) {
        seen.push(value)
      },
    },
  })
  registerOrganization(store, "org-a")
  await Vue.nextTick()
  t.deepEqual(seen, [true])
  vm.$destroy()
})

test("two organizations stay isolated", async (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  registerOrganization(store, "org-b")
  const accessorA = createOrganizationStoreAccessor(store, "org-a")
  const accessorB = createOrganizationStoreAccessor(store, "org-b")

  await accessorA.dispatch("loadOrganization", "Alpha")
  accessorA.commit("members/setList", ["alice"])

  t.true(accessorA.isReady())
  t.false(accessorB.isReady())
  t.is(accessorA.get("organizationName"), "Alpha")
  t.is(accessorB.get("organizationName", "none"), "none")
  t.deepEqual(accessorA.get("members/list"), ["alice"])
  t.deepEqual(accessorB.get("members/list"), [])

  accessorB.commit("members/setList", ["bob"])
  t.deepEqual(accessorA.state("members/list"), ["alice"])
  t.deepEqual(accessorB.state("members/list"), ["bob"])
  // state is a function: each organization owns its own object
  t.not(accessorA.state("members"), accessorB.state("members"))
})

test("an accessor for an unregistered organization ignores another one's module", (t) => {
  const store = createStore()
  registerOrganization(store, "org-a")
  const accessorB = createOrganizationStoreAccessor(store, "org-b")
  t.false(accessorB.isRegistered())
  t.is(accessorB.get("members/list", "fallback"), "fallback")
})
