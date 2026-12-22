import { computeServiceLanguage } from "../../tools/transcriptionCreate/computeServiceLanguage.js"

/**
 * The services able to transcribe a language, as the "new transcription"
 * modal decides it: one listing it, or one detecting the language.
 * @param {object[]} services - GET /services
 * @param {string} language - a bare code ("fr") or "*" for detection
 * @returns {object[]}
 */
export function computeLanguageServices(services, language) {
  return services.filter(
    (service) => computeServiceLanguage(service, [language]) !== null,
  )
}
