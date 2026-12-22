const model = require(`${process.cwd()}/lib/mongodb/models`)
const { ConversationError } = require(
  `${process.cwd()}/components/WebServer/error/exception/conversation`,
)
const { HotwordDictionaryForbidden } = require(
  `${process.cwd()}/components/WebServer/error/exception/hotwordDictionary`,
)
const { mergeDictionaries } = require(
  `${process.cwd()}/lib/dao/hotwordDictionary/words`,
)
const { parseConfig } = require(
  `${process.cwd()}/components/WebServer/controllers/speakerIdentification/injection`,
)

function parseDictionaryIds(raw) {
  if (raw === undefined || raw === null || raw === "") return []
  let ids
  try {
    ids = JSON.parse(raw)
  } catch (err) {
    ids = null
  }
  if (!Array.isArray(ids)) {
    throw new ConversationError(
      "hotwordDictionaries must be a JSON array of dictionary ids",
    )
  }
  return [...new Set(ids.map((id) => String(id)))]
}

// The dictionary of the organization with this id, or null
async function findDictionary(id, organizationId) {
  const result = await model.hotwordDictionaries.getByIdInOrganization(
    id,
    organizationId,
  )
  if (!Array.isArray(result) || result.length === 0) return null
  return result[0]
}

// The favorite dictionary of the organization goes with every transcription:
// added after the chosen ones, unless it is one of them
async function withFavorite(dictionaries, organizationId) {
  const favorites =
    await model.hotwordDictionaries.getFavoriteByOrganizationId(organizationId)
  if (!Array.isArray(favorites)) return dictionaries

  const chosenIds = dictionaries.map(({ _id }) => String(_id))
  const added = favorites.filter(({ _id }) => !chosenIds.includes(String(_id)))
  return [...dictionaries, ...added]
}

// What a transcription keeps of its dictionaries: the merged words it is sent
// with, and a copy of each dictionary for the media
function computeHotwords(dictionaries) {
  return {
    words: mergeDictionaries(dictionaries),
    dictionaries: dictionaries.map(({ name, words }) => ({ name, words })),
  }
}

// Reads the dictionaries requested in the body, checks each one exists in the
// organization, and returns their words and content for the media
async function readHotwords(body, organizationId) {
  const ids = parseDictionaryIds(body.hotwordDictionaries)
  const dictionaries = await Promise.all(
    ids.map((id) => findDictionary(id, organizationId)),
  )
  if (dictionaries.includes(null)) throw new HotwordDictionaryForbidden()
  return computeHotwords(await withFavorite(dictionaries, organizationId))
}

// A recording is transcribed once it ends: the dictionaries chosen when it
// started are read then, with their words of that moment. One deleted since
// is left out rather than failing the transcription.
// Without a list of ids, an upload sent again: its config is kept as it was.
async function injectHotwords(transcription, organizationId) {
  const ids = transcription.hotwordDictionaryIds
  if (!Array.isArray(ids) || !organizationId) return

  const found = await Promise.all(
    ids.map((id) => findDictionary(String(id), organizationId)),
  )
  const hotwords = computeHotwords(
    await withFavorite(found.filter(Boolean), organizationId),
  )
  if (hotwords.dictionaries.length === 0) return

  transcription.hotwordDictionaries = hotwords.dictionaries
  if (hotwords.words.length > 0) {
    transcription.transcriptionConfig = {
      ...parseConfig(transcription.transcriptionConfig),
      hotwords: hotwords.words,
    }
  }
}

module.exports = { readHotwords, injectHotwords }
