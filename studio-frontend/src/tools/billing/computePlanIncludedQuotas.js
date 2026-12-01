/**
 * What the plan itself grants, read from the plan lines of the balances: the
 * transcription minutes and AI credits of a period, and when they reset.
 * Pure: no i18n and no formatting.
 * @param {Array} balances - from computeAvailableBalances
 * @returns {{minutes: number, credits: number, resetAt: string|null}|null}
 *   null unless the plan grants both
 */
export function computePlanIncludedQuotas(balances) {
  const transcription = findPlanSource(balances, "transcription")
  const ai = findPlanSource(balances, "ai")
  if (!transcription || !ai) return null
  return {
    minutes: transcription.total,
    credits: ai.total,
    resetAt: transcription.resetAt || ai.resetAt || null,
  }
}

function findPlanSource(balances, key) {
  const balance = (balances || []).find((b) => b.key === key)
  return balance?.sources?.find((source) => source.type === "plan") || null
}
