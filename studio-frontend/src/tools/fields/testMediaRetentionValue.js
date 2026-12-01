import { MEDIA_RETENTION_UNITS } from "../../const/mediaRetentionUnits.js"

export const MEDIA_RETENTION_MAX_VALUE = 120

// Duration of the retention ("6M"): a whole number from 1 to the maximum
// followed by a unit of the retention, or empty when it is switched off
export function testMediaRetentionValue(field, t) {
  field.error = null
  field.valid = false

  const value = String(field.value ?? "").trim()
  const count = value.slice(0, -1)
  const isDuration =
    /^\d+$/.test(count) &&
    Number(count) >= 1 &&
    Number(count) <= MEDIA_RETENTION_MAX_VALUE &&
    value.slice(-1) in MEDIA_RETENTION_UNITS

  if (value === "" || isDuration) {
    field.valid = true
  } else {
    field.error = t("organisation.media_retention.value_error", {
      max: MEDIA_RETENTION_MAX_VALUE,
    })
  }
  return field.valid
}
