jest.mock(
  `${process.cwd()}/lib/mongodb/model`,
  () =>
    class {
      getObjectId(id) {
        return `id:${id}`
      }
      now() {
        return "now"
      }
    },
)

const model = require(
  `${process.cwd()}/lib/mongodb/models/organization/hotwordDictionaries`,
)

describe("hotword dictionary model", () => {
  const updateOne = jest.fn()

  beforeEach(() => {
    updateOne.mockReset().mockResolvedValue({ modifiedCount: 1 })
    model.getCollection = () => ({ updateOne })
  })

  it("adds each word, the others being kept", async () => {
    await model.addWords("dict1", ["LinTO", "Twake"])
    expect(updateOne).toHaveBeenCalledWith(
      { _id: "id:dict1" },
      {
        $addToSet: { words: { $each: ["LinTO", "Twake"] } },
        $set: { last_update: "now" },
      },
    )
  })

  it("removes each word, the others being kept", async () => {
    await model.removeWords("dict1", ["LinTO", "Twake"])
    expect(updateOne).toHaveBeenCalledWith(
      { _id: "id:dict1" },
      {
        $pull: { words: { $in: ["LinTO", "Twake"] } },
        $set: { last_update: "now" },
      },
    )
  })

  it("creates a dictionary that is not the favorite", async () => {
    model.mongoInsert = jest.fn().mockResolvedValue({ insertedCount: 1 })
    await model.create({ name: "Products", organizationId: "org1", words: [] })
    expect(model.mongoInsert).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "id:org1", favorite: false }),
    )
  })

  it("reads the favorite of an organization", async () => {
    model.mongoRequest = jest.fn().mockResolvedValue([])
    await model.getFavoriteByOrganizationId("org1")
    expect(model.mongoRequest).toHaveBeenCalledWith({
      organizationId: "id:org1",
      favorite: true,
    })
  })

  it("unmarks the other favorites of the organization only", async () => {
    model.mongoUpdateMany = jest.fn().mockResolvedValue({ modifiedCount: 1 })
    await model.unmarkOtherFavorites("dict1", "org1")
    expect(model.mongoUpdateMany).toHaveBeenCalledWith(
      {
        _id: { $ne: "id:dict1" },
        organizationId: "id:org1",
        favorite: true,
      },
      { favorite: false },
    )
  })

  it("returns a failure as a value", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {})
    updateOne.mockRejectedValue(new Error("down"))
    expect(await model.addWords("dict1", ["LinTO"])).toBeInstanceOf(Error)
    log.mockRestore()
  })
})
