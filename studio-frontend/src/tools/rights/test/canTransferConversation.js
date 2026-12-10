import test from "ava"
import { canTransferConversation } from "../canTransferConversation.js"

const organization = {
  _id: "org",
  users: [
    { userId: "maintainer", role: 5 },
    { userId: "member", role: 1 },
  ],
}
const conversation = { owner: "owner", organization: { organizationId: "org" } }

test("the owner can transfer", (t) => {
  t.true(canTransferConversation(conversation, "owner", organization))
  t.true(canTransferConversation(conversation, "owner", undefined))
})

test("a maintainer of the organization can transfer", (t) => {
  t.true(canTransferConversation(conversation, "maintainer", organization))
})

test("a plain member cannot transfer", (t) => {
  t.false(canTransferConversation(conversation, "member", organization))
})

test("a maintainer of another organization cannot transfer", (t) => {
  const other = { ...organization, _id: "other" }
  t.false(canTransferConversation(conversation, "maintainer", other))
})

test("nothing to transfer without conversation or user", (t) => {
  t.false(canTransferConversation(null, "owner", organization))
  t.false(canTransferConversation(conversation, null, organization))
})
