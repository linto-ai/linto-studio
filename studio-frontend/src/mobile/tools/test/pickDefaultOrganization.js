import test from "ava"
import { pickDefaultOrganization } from "../pickDefaultOrganization.js"

const organizations = [
  { _id: "team", personal: false, owner: "boss" },
  { _id: "mine", personal: true, owner: "me" },
  { _id: "other", personal: true, owner: "someone" },
]

test("pickDefaultOrganization() prefers the remembered organization", (t) => {
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: "other",
      favoriteId: "team",
    }),
    "other",
  )
})

test("pickDefaultOrganization() ignores a remembered organization the user left", (t) => {
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: "gone",
      favoriteId: "team",
    }),
    "team",
  )
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: "gone",
      favoriteId: null,
    }),
    "mine",
  )
})

test("pickDefaultOrganization() prefers the favorite, then the personal space", (t) => {
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: null,
      favoriteId: "team",
    }),
    "team",
  )
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: null,
      favoriteId: "gone",
    }),
    "mine",
  )
  t.is(
    pickDefaultOrganization(organizations, {
      userId: "me",
      rememberedId: null,
      favoriteId: null,
    }),
    "mine",
  )
})

test("pickDefaultOrganization() falls back to the first organization", (t) => {
  t.is(
    pickDefaultOrganization([organizations[0]], {
      userId: "me",
      rememberedId: null,
      favoriteId: null,
    }),
    "team",
  )
  t.is(
    pickDefaultOrganization([], {
      userId: "me",
      rememberedId: "team",
      favoriteId: null,
    }),
    null,
  )
})
