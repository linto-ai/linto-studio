/**
 * Formats the UTC day of a date, with no time (e.g. "31 janv. 2030"). For a
 * date that names a day, stored as its end in UTC (a manual plan's
 * validUntil): read in local time, it would show the next day east of UTC.
 * @param {string} dateString - ISO date string
 * @param {string} locale - BCP-47 tag, e.g. this.$i18n.locale ("fr-FR")
 * @returns {string} formatted day, or "" for an empty/invalid input
 */
export function formatUtcDay(dateString, locale = "fr-FR") {
  if (!dateString) return ""
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
}
