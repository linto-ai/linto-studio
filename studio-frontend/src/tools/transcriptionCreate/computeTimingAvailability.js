import {
  filterByMetaSecurityLevel,
  filterBySecurityLevel,
} from "../rights/filterBySecurityLevel.js"

/**
 * What the organization can transcribe at a security level: going live takes
 * a profile, the version made at the end a service.
 * @param {number} securityLevel
 * @param {{ profiles: object[], services: object[] }} catalog
 * @returns {{ live: boolean, offline: boolean }}
 */
export function computeTimingAvailability(securityLevel, catalog) {
  return {
    live: filterByMetaSecurityLevel(catalog.profiles, securityLevel).length > 0,
    offline: filterBySecurityLevel(catalog.services, securityLevel).length > 0,
  }
}
