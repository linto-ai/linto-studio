import { MEDIA_RETENTION_UNITS } from "../const/mediaRetentionUnits.js"

// mediaRetention of an organization -> value of DurationInput ("6M").
// No retention gives an empty duration.
export function mediaRetentionToDuration(retention) {
  const step = Object.keys(MEDIA_RETENTION_UNITS).find(
    (key) => MEDIA_RETENTION_UNITS[key] === retention?.unit,
  )
  if (!step || !retention.value) return ""
  return `${retention.value}${step}`
}
