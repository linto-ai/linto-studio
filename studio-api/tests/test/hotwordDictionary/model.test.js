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

  it("returns a failure as a value", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {})
    updateOne.mockRejectedValue(new Error("down"))
    expect(await model.addWords("dict1", ["LinTO"])).toBeInstanceOf(Error)
    log.mockRestore()
  })
})
