// Activity log entry of a channel: the transcriber profile is logged without its secrets and backends.

jest.mock("debug", () => () => () => {})
jest.mock(`${process.cwd()}/lib/utility/axios`, () => ({}))
jest.mock(`${process.cwd()}/lib/mongodb/models`, () => ({}))

const context = require(`${process.cwd()}/lib/logger/context`)

describe("createChannelContext", () => {
  test("logs the transcriber profile without key, translations and backends", async () => {
    const channel = {
      id: 7,
      translations: [],
      transcriberProfile: {
        config: {
          type: "voxstral",
          name: "Voxtral",
          endpoint: "ws://gpu1:8000",
          key: "secret",
          availableTranslations: ["fr"],
          backends: [{ name: "voxtral-1", endpoint: "ws://gpu1:8000" }],
        },
      },
    }

    const ctx = await context.createChannelContext(
      { id: "sess-1", name: "S1", visibility: "private" },
      channel,
      "mount",
    )

    expect(ctx.channel).toEqual({
      channelId: 7,
      translations: [],
      type: "voxstral",
      name: "Voxtral",
      endpoint: "ws://gpu1:8000",
    })
  })
})
