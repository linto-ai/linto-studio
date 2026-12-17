jest.mock(`${process.cwd()}/lib/mongodb/driver`, () => ({}))

const users = require(`${process.cwd()}/lib/mongodb/models/user/users`)

const owner = { _id: "1", email: "bob@corp.com" }
const other = {
  _id: "2",
  email: "alice@corp.com",
  verifiedEmail: ["bob@corp.com", "alice@corp.com"],
}

function found(...accounts) {
  jest.spyOn(users, "mongoRequest").mockResolvedValue(accounts)
}

describe("users model: getByEmail", () => {
  test("the primary address wins over another account's verified one", async () => {
    found(other, owner)
    expect(await users.getByEmail(" Bob@Corp.com", true)).toEqual([owner])
  })

  test("falls back to the verified addresses", async () => {
    found(other)
    expect(await users.getByEmail("bob@corp.com")).toEqual([other])
  })

  test("unknown address", async () => {
    found()
    expect(await users.getByEmail("nobody@corp.com")).toEqual([])
  })
})
