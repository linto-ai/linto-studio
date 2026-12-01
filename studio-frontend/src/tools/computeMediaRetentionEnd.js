// When a media created at `now` gets deleted with this mediaRetention. A month
// or a year keeps the day of the month, or the last day of a shorter month,
// like moment in studio-api. null when the retention is not a whole count of
// one of its units.
export function computeMediaRetentionEnd({ value, unit }, now) {
  const end = new Date(now)
  const day = end.getDate()
  const months = unit === "year" ? 12 * value : value

  switch (true) {
    case !Number.isInteger(value) || value < 1:
      return null
    case unit === "hour":
      end.setHours(end.getHours() + value)
      return end
    case unit === "day":
      end.setDate(day + value)
      return end
    case unit === "week":
      end.setDate(day + 7 * value)
      return end
    case unit === "month" || unit === "year": {
      // From the first of the month, no month is skipped by an overflow
      end.setDate(1)
      end.setMonth(end.getMonth() + months)
      const lastDay = new Date(
        end.getFullYear(),
        end.getMonth() + 1,
        0,
      ).getDate()
      end.setDate(Math.min(day, lastDay))
      return end
    }
    default:
      return null
  }
}
