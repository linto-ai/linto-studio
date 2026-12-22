const mockModel = {
  hotwordDictionaries: {
    create: jest.fn(),
    getByIdInOrganization: jest.fn(),
    getByOrganizationId: jest.fn(),
    getByOrganizationIdAndName: jest.fn(),
    update: jest.fn(),
    unmarkOtherFavorites: jest.fn(),
    addWords: jest.fn(),
    removeWords: jest.fn(),
    delete: jest.fn(),
  },
}
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => mockModel)

const {
  createHotwordDictionary,
  updateHotwordDictionary,
  addHotwords,
  removeHotwords,
  deleteHotwordDictionary,
} = require(
  `${process.cwd()}/components/WebServer/routecontrollers/organizations/hotwordDictionary`,
)

const ORG_ID = "0123456789abcdef01234567"
const stored = {
  _id: { toString: () => "dict1" },
  name: "Products",
  description: "",
  words: ["LinTO"],
}

async function run(controller, { params = {}, body = {} } = {}) {
  const req = { params: { organizationId: ORG_ID, ...params }, body }
  const res = {
    status: jest.fn(function () {
      return this
    }),
    send: jest.fn(),
  }
  const next = jest.fn()
  await controller(req, res, next)
  return { res, next }
}

describe("hotword dictionaries", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockModel.hotwordDictionaries.getByIdInOrganization.mockResolvedValue([
      stored,
    ])
    mockModel.hotwordDictionaries.getByOrganizationIdAndName.mockResolvedValue(
      [],
    )
    mockModel.hotwordDictionaries.create.mockResolvedValue({
      insertedCount: 1,
      insertedId: { toString: () => "dict1" },
    })
    mockModel.hotwordDictionaries.update.mockResolvedValue({
      modifiedCount: 1,
    })
    mockModel.hotwordDictionaries.unmarkOtherFavorites.mockResolvedValue({
      modifiedCount: 0,
    })
    mockModel.hotwordDictionaries.addWords.mockResolvedValue({
      modifiedCount: 1,
    })
    mockModel.hotwordDictionaries.removeWords.mockResolvedValue({
      modifiedCount: 1,
    })
    mockModel.hotwordDictionaries.delete.mockResolvedValue({ deletedCount: 1 })
  })

  it("adds the words the dictionary does not hold yet", async () => {
    const { res, next } = await run(addHotwords, {
      params: { dictionaryId: "dict1" },
      body: { words: [" Twake ", "linto"] },
    })
    expect(next).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.addWords).toHaveBeenCalledWith(
      stored._id,
      ["Twake"],
    )
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.send).toHaveBeenCalledWith(stored)
  })

  it("removes the given words only", async () => {
    const { res, next } = await run(removeHotwords, {
      params: { dictionaryId: "dict1" },
      body: { words: ["LinTO"] },
    })
    expect(next).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.removeWords).toHaveBeenCalledWith(
      stored._id,
      ["LinTO"],
    )
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it("refuses to add or remove invalid words", async () => {
    for (const controller of [addHotwords, removeHotwords]) {
      for (const body of [{}, { words: "LinTO" }, { words: ["a, b"] }]) {
        const { next } = await run(controller, {
          params: { dictionaryId: "dict1" },
          body,
        })
        expect(next.mock.calls[0][0].status).toBe(400)
      }
    }
    expect(mockModel.hotwordDictionaries.addWords).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.removeWords).not.toHaveBeenCalled()
  })

  it("answers the dictionary as it is after the change of words", async () => {
    const changed = { ...stored, words: ["Twake"] }
    for (const controller of [addHotwords, removeHotwords]) {
      mockModel.hotwordDictionaries.getByIdInOrganization
        .mockResolvedValueOnce([stored])
        .mockResolvedValueOnce([changed])
      const { res } = await run(controller, {
        params: { dictionaryId: "dict1" },
        body: { words: ["Twake"] },
      })
      expect(res.send).toHaveBeenCalledWith(changed)
    }
  })

  it("passes on a failure of the database", async () => {
    mockModel.hotwordDictionaries.addWords.mockResolvedValue(new Error("down"))
    mockModel.hotwordDictionaries.removeWords.mockResolvedValue(
      new Error("down"),
    )
    for (const controller of [addHotwords, removeHotwords]) {
      const { res, next } = await run(controller, {
        params: { dictionaryId: "dict1" },
        body: { words: ["Twake"] },
      })
      expect(next.mock.calls[0][0].message).toBe("down")
      expect(res.send).not.toHaveBeenCalled()
    }
  })

  it("creates a dictionary with its cleaned words", async () => {
    const { res } = await run(createHotwordDictionary, {
      body: { name: " Products ", words: [" LinTO ", "linto", "Twake"] },
    })
    expect(mockModel.hotwordDictionaries.create).toHaveBeenCalledWith({
      name: "Products",
      description: "",
      organizationId: ORG_ID,
      words: ["LinTO", "Twake"],
    })
    expect(res.status).toHaveBeenCalledWith(201)
  })

  it("refuses a dictionary without name or with invalid words", async () => {
    const unnamed = await run(createHotwordDictionary, { body: { words: [] } })
    expect(unnamed.next.mock.calls[0][0].status).toBe(400)

    const withComma = await run(createHotwordDictionary, {
      body: { name: "Products", words: ["LinTO, Twake"] },
    })
    expect(withComma.next.mock.calls[0][0].status).toBe(400)
    expect(mockModel.hotwordDictionaries.create).not.toHaveBeenCalled()
  })

  it("refuses a name already taken in the organization", async () => {
    mockModel.hotwordDictionaries.getByOrganizationIdAndName.mockResolvedValue([
      stored,
    ])
    const { next } = await run(createHotwordDictionary, {
      body: { name: "products" },
    })
    expect(next.mock.calls[0][0].status).toBe(409)
  })

  it("lets a dictionary keep its own name on update", async () => {
    mockModel.hotwordDictionaries.getByOrganizationIdAndName.mockResolvedValue([
      stored,
    ])
    const { res, next } = await run(updateHotwordDictionary, {
      params: { dictionaryId: "dict1" },
      body: { name: "Products", words: ["Twake"] },
    })
    expect(next).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.update).toHaveBeenCalledWith({
      _id: stored._id,
      name: "Products",
      words: ["Twake"],
    })
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it("makes a dictionary the favorite in place of the previous one", async () => {
    const { unmarkOtherFavorites, update } = mockModel.hotwordDictionaries
    const { res, next } = await run(updateHotwordDictionary, {
      params: { dictionaryId: "dict1" },
      body: { favorite: true },
    })
    expect(next).not.toHaveBeenCalled()
    expect(unmarkOtherFavorites).toHaveBeenCalledWith(stored._id, ORG_ID)
    expect(update).toHaveBeenCalledWith({ _id: stored._id, favorite: true })
    expect(unmarkOtherFavorites.mock.invocationCallOrder[0]).toBeLessThan(
      update.mock.invocationCallOrder[0],
    )
    expect(res.status).toHaveBeenCalledWith(200)
  })

  it("unmarks the favorite without touching the other dictionaries", async () => {
    const { next } = await run(updateHotwordDictionary, {
      params: { dictionaryId: "dict1" },
      body: { favorite: false },
    })
    expect(next).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.update).toHaveBeenCalledWith({
      _id: stored._id,
      favorite: false,
    })
    expect(
      mockModel.hotwordDictionaries.unmarkOtherFavorites,
    ).not.toHaveBeenCalled()
  })

  it("refuses a favorite that is not a boolean", async () => {
    const { next } = await run(updateHotwordDictionary, {
      params: { dictionaryId: "dict1" },
      body: { favorite: "true" },
    })
    expect(next.mock.calls[0][0].status).toBe(400)
    expect(
      mockModel.hotwordDictionaries.unmarkOtherFavorites,
    ).not.toHaveBeenCalled()
    expect(mockModel.hotwordDictionaries.update).not.toHaveBeenCalled()
  })

  it("hides the dictionary of another organization", async () => {
    mockModel.hotwordDictionaries.getByIdInOrganization.mockResolvedValue([])
    for (const controller of [
      updateHotwordDictionary,
      addHotwords,
      removeHotwords,
      deleteHotwordDictionary,
    ]) {
      const { next } = await run(controller, {
        params: { dictionaryId: "dict1" },
      })
      expect(next.mock.calls[0][0].status).toBe(404)
    }
    expect(
      mockModel.hotwordDictionaries.getByIdInOrganization,
    ).toHaveBeenCalledWith("dict1", ORG_ID)
    expect(mockModel.hotwordDictionaries.delete).not.toHaveBeenCalled()
  })
})
