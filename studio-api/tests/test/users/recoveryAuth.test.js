jest.mock(`${process.cwd()}/lib/logger/logger`, () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}))
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({
  users: { getByEmail: jest.fn(), generateMagicLink: jest.fn() },
}))
jest.mock(`${process.cwd()}/lib/mailer/mailing`, () => ({
  resetPassword: jest.fn(async () => true),
}))
jest.mock(`${process.cwd()}/lib/dao/schema/validator`, () => () => true)
for (const dep of [
  "controllers/files/store",
  "controllers/organization/utility",
  "controllers/user/utility",
  "config/passport/token/generator",
]) {
  jest.mock(`${process.cwd()}/components/WebServer/${dep}`, () => ({}))
}
jest.mock(
  `${process.cwd()}/components/WebServer/controllers/speakerIdentification/triggers`,
  () => ({ renameUserSpeaker: jest.fn() }),
)

const logger = require(`${process.cwd()}/lib/logger/logger`)
const model = require(`${process.cwd()}/lib/mongodb/models`)
const Mailing = require(`${process.cwd()}/lib/mailer/mailing`)
const { recoveryAuth } = require(
  `${process.cwd()}/components/WebServer/routecontrollers/users/users`,
)

const EMAIL = "bob@corp.com"

async function post(...accounts) {
  model.users.getByEmail.mockResolvedValue(accounts)
  const req = { body: { email: EMAIL } }
  const res = { status: jest.fn(() => res), send: jest.fn() }
  const next = jest.fn()
  await recoveryAuth(req, res, next)
  expect(next).not.toHaveBeenCalled()
  return {
    status: res.status.mock.calls[0][0],
    body: res.send.mock.calls[0][0],
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  model.users.generateMagicLink.mockResolvedValue({
    modifiedCount: 1,
    data: { magicId: "magic" },
  })
})

describe("forgotten password", () => {
  test("sends the link to the account", async () => {
    const { status } = await post({ _id: "1", email: EMAIL })

    expect(status).toBe(200)
    expect(Mailing.resetPassword).toHaveBeenCalledWith(
      EMAIL,
      expect.anything(),
      "magic",
    )
    expect(logger.warn).not.toHaveBeenCalled()
  })

  test("an address shared by several accounts sends nothing but is logged", async () => {
    const known = await post({ _id: "1", email: EMAIL })
    Mailing.resetPassword.mockClear()

    const shared = await post({ _id: "1" }, { _id: "2" })

    expect(shared).toEqual(known)
    expect(Mailing.resetPassword).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining("1, 2"))
  })

  test("an unknown address gets the same answer", async () => {
    const known = await post({ _id: "1", email: EMAIL })
    Mailing.resetPassword.mockClear()

    expect(await post()).toEqual(known)
    expect(Mailing.resetPassword).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })
})
