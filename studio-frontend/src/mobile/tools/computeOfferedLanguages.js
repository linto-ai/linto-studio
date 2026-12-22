import { AUTO_LANGUAGE } from "../../const/transcriptionCreate.js"
import { computeLanguageCode } from "../../tools/computeLanguageCode.js"
import { computeServiceLanguages } from "../../tools/transcriptionCreate/computeServiceLanguages.js"

/**
 * The languages a recording can be transcribed in, whatever the model, as
 * the "new transcription" modal offers them: detection first when a service
 * can detect, then the bare codes ("fr") the services list.
 * @param {object[]} services - GET /services
 * @returns {string[]}
 */
export function computeOfferedLanguages(services) {
  const listed = services.flatMap(computeServiceLanguages)
  const codes = new Set(
    listed
      .filter((code) => code !== AUTO_LANGUAGE)
      .map((code) => computeLanguageCode(code)),
  )
  return listed.includes(AUTO_LANGUAGE) ? [AUTO_LANGUAGE, ...codes] : [...codes]
}
