import { MEDIA_RETENTION_UNITS } from "../const/mediaRetentionUnits.js"

// Value of DurationInput ("6M") -> mediaRetention of PATCH /organizations/:id.
// An empty duration means no retention: the media are kept.
export function durationToMediaRetention(duration) {
  if (!duration) return null
  return {
    value: Number(duration.slice(0, -1)),
    unit: MEDIA_RETENTION_UNITS[duration.slice(-1)],
  }
}
