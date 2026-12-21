import { computeDefaultService } from "../../tools/transcriptionCreate/computeDefaultService.js"
import { computeLanguageServices } from "./computeLanguageServices.js"

/**
 * The service to transcribe a language with: the preferred one when it can,
 * else the recommended one among those following the language rather than
 * detecting it (see computeDefaultService). Null when none can.
 * @param {object[]} services - GET /services
 * @param {string} language - a bare code ("fr") or "*" for detection
 * @param {string|null} preferredServiceName
 * @returns {object|null}
 */
export function pickLanguageService(services, language, preferredServiceName) {
  const able = computeLanguageServices(services, language)
  return (
    able.find((service) => service.serviceName === preferredServiceName) ??
    computeDefaultService(able, [language])
  )
}
