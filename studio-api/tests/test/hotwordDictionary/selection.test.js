const mockModel = {
  hotwordDictionaries: {
    getByIdInOrganization: jest.fn(),
    getFavoriteByOrganizationId: jest.fn(),
  },
}
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => mockModel)

const { readHotwords, injectHotwords } = require(
  `${process.cwd()}/components/WebServer/controllers/hotwordDictionary/selection`,
)

const ORG_ID = "0123456789abcdef01234567"
const dictionaries = {
  products: { _id: "products", name: "Products", words: ["LinTO"] },
  people: { _id: "people", name: "People", words: ["linto", "Ada Lovelace"] },
}
const company = { _id: "company", name: "Company", words: ["Linagora"] }

function setFavorite(dictionary) {
  mockModel.hotwordDictionaries.getFavoriteByOrganizationId.mockResolvedValue([
    dictionary,
  ])
}

beforeEach(() => {
  jest.clearAllMocks()
  mockModel.hotwordDictionaries.getFavoriteByOrganizationId.mockResolvedValue(
    [],
  )
})

describe("readHotwords", () => {
  beforeEach(() => {
    mockModel.hotwordDictionaries.getByIdInOrganization.mockImplementation(
      async (id, organizationId) => {
        if (organizationId !== ORG_ID || !dictionaries[id]) return []
        return [dictionaries[id]]
      },
    )
  })

  it("returns no word when the upload names no dictionary", async () => {
    const none = { words: [], dictionaries: [] }
    expect(await readHotwords({}, ORG_ID)).toEqual(none)
    expect(await readHotwords({ hotwordDictionaries: "" }, ORG_ID)).toEqual(
      none,
    )
    expect(await readHotwords({ hotwordDictionaries: "[]" }, ORG_ID)).toEqual(
      none,
    )
  })

  it("merges the words of the named dictionaries and gives each one as it is", async () => {
    const body = { hotwordDictionaries: JSON.stringify(["products", "people"]) }
    expect(await readHotwords(body, ORG_ID)).toEqual({
      words: ["LinTO", "Ada Lovelace"],
      dictionaries: [
        { name: "Products", words: ["LinTO"] },
        { name: "People", words: ["linto", "Ada Lovelace"] },
      ],
    })
  })

  it("refuses a dictionary that is unknown or of another organization", async () => {
    const body = { hotwordDictionaries: JSON.stringify(["products"]) }
    await expect(readHotwords(body, "another")).rejects.toMatchObject({
      status: 403,
    })
    const missing = { hotwordDictionaries: JSON.stringify(["missing"]) }
    await expect(readHotwords(missing, ORG_ID)).rejects.toMatchObject({
      status: 403,
    })
  })

  it("refuses what is not a list of ids", async () => {
    for (const value of ["products", '{"id":"products"}']) {
      await expect(
        readHotwords({ hotwordDictionaries: value }, ORG_ID),
      ).rejects.toMatchObject({ status: 400 })
    }
  })

  it("forces the favorite when the upload names no dictionary", async () => {
    setFavorite(company)
    expect(await readHotwords({}, ORG_ID)).toEqual({
      words: ["Linagora"],
      dictionaries: [{ name: "Company", words: ["Linagora"] }],
    })
    expect(
      mockModel.hotwordDictionaries.getFavoriteByOrganizationId,
    ).toHaveBeenCalledWith(ORG_ID)
  })

  it("adds the favorite after the named dictionaries", async () => {
    setFavorite(company)
    const body = { hotwordDictionaries: JSON.stringify(["products"]) }
    expect(await readHotwords(body, ORG_ID)).toEqual({
      words: ["LinTO", "Linagora"],
      dictionaries: [
        { name: "Products", words: ["LinTO"] },
        { name: "Company", words: ["Linagora"] },
      ],
    })
  })

  it("adds nothing when the favorite is one of the named dictionaries", async () => {
    setFavorite(dictionaries.people)
    const body = { hotwordDictionaries: JSON.stringify(["products", "people"]) }
    expect(await readHotwords(body, ORG_ID)).toEqual({
      words: ["LinTO", "Ada Lovelace"],
      dictionaries: [
        { name: "Products", words: ["LinTO"] },
        { name: "People", words: ["linto", "Ada Lovelace"] },
      ],
    })
  })

  it("goes without the favorite when it cannot be read", async () => {
    mockModel.hotwordDictionaries.getFavoriteByOrganizationId.mockResolvedValue(
      new Error("down"),
    )
    const body = { hotwordDictionaries: JSON.stringify(["products"]) }
    expect(await readHotwords(body, ORG_ID)).toEqual({
      words: ["LinTO"],
      dictionaries: [{ name: "Products", words: ["LinTO"] }],
    })
  })
})

describe("injectHotwords", () => {
  beforeEach(() => {
    mockModel.hotwordDictionaries.getByIdInOrganization.mockImplementation(
      async (id, organizationId) => {
        if (organizationId !== ORG_ID || !dictionaries[id]) return []
        return [dictionaries[id]]
      },
    )
  })

  function recordingTranscription(hotwordDictionaryIds) {
    return {
      transcriptionConfig: { language: "fr-FR" },
      hotwordDictionaryIds,
    }
  }

  it("adds the words of the chosen dictionaries to the config, and a copy of each one", async () => {
    const transcription = recordingTranscription(["products", "people"])
    await injectHotwords(transcription, ORG_ID)
    expect(transcription.transcriptionConfig).toEqual({
      language: "fr-FR",
      hotwords: ["LinTO", "Ada Lovelace"],
    })
    expect(transcription.hotwordDictionaries).toEqual([
      { name: "Products", words: ["LinTO"] },
      { name: "People", words: ["linto", "Ada Lovelace"] },
    ])
  })

  it("leaves out a dictionary deleted since, or of another organization", async () => {
    const transcription = recordingTranscription(["missing", "products"])
    await injectHotwords(transcription, ORG_ID)
    expect(transcription.transcriptionConfig.hotwords).toEqual(["LinTO"])
    expect(transcription.hotwordDictionaries).toEqual([
      { name: "Products", words: ["LinTO"] },
    ])

    const elsewhere = recordingTranscription(["products"])
    await injectHotwords(elsewhere, "another")
    expect(elsewhere).toEqual(recordingTranscription(["products"]))
  })

  it("changes nothing without a chosen dictionary nor a favorite", async () => {
    for (const ids of [undefined, []]) {
      const transcription = recordingTranscription(ids)
      await injectHotwords(transcription, ORG_ID)
      expect(transcription).toEqual(recordingTranscription(ids))
    }
  })

  it("keeps the copy of an empty dictionary but sends no word", async () => {
    dictionaries.empty = { name: "Empty", words: [] }
    const transcription = recordingTranscription(["empty"])
    await injectHotwords(transcription, ORG_ID)
    delete dictionaries.empty
    expect(transcription.transcriptionConfig).toEqual({ language: "fr-FR" })
    expect(transcription.hotwordDictionaries).toEqual([
      { name: "Empty", words: [] },
    ])
  })

  it("forces the favorite on a recording without chosen dictionary", async () => {
    setFavorite(company)
    const transcription = recordingTranscription([])
    await injectHotwords(transcription, ORG_ID)
    expect(transcription.transcriptionConfig).toEqual({
      language: "fr-FR",
      hotwords: ["Linagora"],
    })
    expect(transcription.hotwordDictionaries).toEqual([
      { name: "Company", words: ["Linagora"] },
    ])
  })

  it("adds the favorite after the chosen dictionaries, once", async () => {
    setFavorite(company)
    const transcription = recordingTranscription(["products"])
    await injectHotwords(transcription, ORG_ID)
    expect(transcription.transcriptionConfig.hotwords).toEqual([
      "LinTO",
      "Linagora",
    ])
    expect(transcription.hotwordDictionaries).toEqual([
      { name: "Products", words: ["LinTO"] },
      { name: "Company", words: ["Linagora"] },
    ])

    setFavorite(dictionaries.products)
    const alreadyChosen = recordingTranscription(["products"])
    await injectHotwords(alreadyChosen, ORG_ID)
    expect(alreadyChosen.hotwordDictionaries).toEqual([
      { name: "Products", words: ["LinTO"] },
    ])
  })

  it("keeps an upload sent again as it was, favorite or not", async () => {
    setFavorite(company)
    const upload = () => ({
      transcriptionConfig: { language: "fr-FR", hotwords: ["LinTO"] },
      hotwordDictionaries: [{ name: "Products", words: ["LinTO"] }],
    })
    const transcription = upload()
    await injectHotwords(transcription, ORG_ID)
    expect(transcription).toEqual(upload())
    expect(
      mockModel.hotwordDictionaries.getFavoriteByOrganizationId,
    ).not.toHaveBeenCalled()
  })
})
