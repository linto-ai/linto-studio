import test from "ava"
import { getStoreModuleState } from "../getStoreModuleState.js"

const ROOT_STATE = {
  org: { abc: { media: { done: { medias: [1] } } } },
  favorites: { conversations: { medias: [2] } },
}

test("walks a nested namespace", (t) => {
  t.deepEqual(getStoreModuleState(ROOT_STATE, "org/abc/media/done"), {
    medias: [1],
  })
})

test("reads a static module", (t) => {
  t.deepEqual(getStoreModuleState(ROOT_STATE, "favorites/conversations"), {
    medias: [2],
  })
})

test("a module not registered is undefined", (t) => {
  t.is(getStoreModuleState(ROOT_STATE, "org/xyz/media/done"), undefined)
})
