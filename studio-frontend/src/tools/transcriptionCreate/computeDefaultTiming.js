/**
 * The timing offered until the user picks one: both when possible.
 * @param {{ live: boolean, offline: boolean }} availability - see computeTimingAvailability
 * @returns {"live" | "offline" | "both"}
 */
export function computeDefaultTiming({ live, offline }) {
  switch (true) {
    case live && offline:
      return "both"
    case offline:
      return "offline"
    case live:
      return "live"
    default:
      return "both"
  }
}
