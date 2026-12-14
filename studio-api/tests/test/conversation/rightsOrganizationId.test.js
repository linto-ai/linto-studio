// The front shows a conversation under its own organization when the user is
// a member of it: the rights carry that organization, for members and
// non-members (shared with them) alike.

jest.mock("debug", () => () => () => {})
jest.mock("music-metadata", () => ({}), { virtual: true })
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  organizations: {
    getById: jest.fn(async () => [
      { _id: "org-1", users: [{ userId: "member-1", role: 1 }] },
    ]),
  },
}))

const { getUserRightFromConversation } = require(
  `${process.cwd()}/components/WebServer/controllers/conversation/utility`,
)

function conversation() {
  return {
    _id: "conv-1",
    organization: {
      organizationId: "org-1",
      membersRight: 1,
      customRights: [],
    },
    sharedWithUsers: [{ userId: "guest-1", right: "1" }],
  }
}

test("a member's rights carry the conversation's organization", async () => {
  const access = await getUserRightFromConversation("member-1", conversation())
  expect(access.organizationId).toBe("org-1")
})

test("a non-member's rights carry the conversation's organization", async () => {
  const access = await getUserRightFromConversation("guest-1", conversation())
  expect(access.organizationId).toBe("org-1")
  expect(access.right).toBe(1)
})
