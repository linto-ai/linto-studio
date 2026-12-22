import generateServiceConfig from "../../tools/generateServiceConfig.js"

/**
 * Builds the upload fields (serviceName, endpoint, lang, config) for a
 * service and the choices a phone user makes: language, speaker separation
 * and the expected number of speakers (0: found by the service).
 * Punctuation follows the service (built-in or its first sub-service).
 * @param {object} service - one entry of GET /services
 * @param {{ language: string, diarization: boolean, speakerCount?: number, speakerIdentificationCollections?: string[] }} choices
 * @returns {object} what apiCreateConversation expects, plus `diarization`
 */
export function buildTranscriptionSettings(
  service,
  {
    language,
    diarization,
    speakerCount = 0,
    speakerIdentificationCollections = [],
  },
) {
  const hasBuiltInPunctuation = ["whisper", "nemo"].includes(service.model_type)
  const punctuationService =
    service.sub_services?.punctuation?.[0]?.service_name
  const diarizationService =
    service.sub_services?.diarization?.[0]?.service_name
  const config = generateServiceConfig(service, {
    languageValue: language,
    punctuationValue: hasBuiltInPunctuation
      ? "disabled"
      : (punctuationService ?? "disabled"),
    diarizationValue:
      diarization && diarizationService ? diarizationService : "disabled",
    speakersNumberValue: speakerCount,
    speakerIdentificationCollections,
  })
  return { ...config, diarization: diarization && !!diarizationService }
}
