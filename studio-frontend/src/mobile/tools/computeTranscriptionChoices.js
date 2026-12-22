import { AUTO_LANGUAGE } from "../../const/transcriptionCreate.js"
import { computeLanguageCode } from "../../tools/computeLanguageCode.js"
import { computeDefaultCollectionIds } from "../../tools/voiceprint/computeDefaultCollectionIds.js"
import { DEFAULT_MEMBERS_RIGHT } from "../const/defaultMembersRight.js"
import { computeOfferedLanguages } from "./computeOfferedLanguages.js"
import { pickLanguageService } from "./pickLanguageService.js"

/**
 * The transcription and sharing choices to start from, given the services
 * offered and what was remembered for the organization. The language comes
 * first: the remembered one if still offered, else the app language, else
 * detection, else the first offered. Then the service: the remembered one
 * if it handles that language, else the recommended one for it (see
 * pickLanguageService). Identification starts on the organization
 * collection.
 * @param {object[]} services - GET /services
 * @param {object|null} saved - readTranscriptionPreferences()
 * @param {string} locale - app locale, e.g. "fr-FR"
 * @param {object[]} [collections] - the organization's voiceprint collections
 * @returns {import("../types/transcriptionChoices.ts").TranscriptionChoices}
 */
export function computeTranscriptionChoices(
  services,
  saved,
  locale,
  collections = [],
) {
  const offered = computeOfferedLanguages(services)
  // Older versions remembered the service's code ("fr-FR")
  const remembered = saved?.language
    ? computeLanguageCode(saved.language)
    : null
  const language =
    [remembered, computeLanguageCode(locale), AUTO_LANGUAGE].find((code) =>
      offered.includes(code),
    ) ??
    offered[0] ??
    AUTO_LANGUAGE
  const service = pickLanguageService(
    services,
    language,
    saved?.serviceName ?? null,
  )
  return {
    serviceName: service?.serviceName ?? null,
    language,
    diarization: saved?.diarization ?? true,
    speakerCount: saved?.speakerCount ?? 0,
    // Not restored from storage: a deleted collection would be sent.
    voiceCollections: computeDefaultCollectionIds(collections),
    // Not restored either: a deleted dictionary would be sent.
    hotwordDictionaries: [],
    membersRight: saved?.membersRight ?? DEFAULT_MEMBERS_RIGHT,
    folderId: saved?.folderId ?? null,
  }
}
