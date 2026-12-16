import { formatMinutesDuration } from "../formatMinutesDuration.js"
import { isLiveRequested } from "./isLiveRequested.js"
import { isOfflineRequested } from "./isOfflineRequested.js"

const IMPORT_CAPABILITY = "import.minutes"
const CONTACT_ADMIN_MESSAGE = { key: "billing.refusal.contact_admin" }

/**
 * The one message of the first step about what keeps the transcription from
 * going further, and what can lift it. Any notice blocks the step.
 * @param {object} params
 * @param {string} params.source - draft.source
 * @param {string} params.timing - draft.timing
 * @param {{ live: boolean, offline: boolean }} params.timingAvailability - see computeTimingAvailability
 * @param {{ messages: object[], action: string|null }|null} params.refusal
 *   what the server refused or would refuse, see computeSaasRefusal. For a
 *   recording that wasn't refused, it means no post-recording minute is left.
 * @param {string} [params.refusedCapability] - capability of that refusal
 * @param {boolean} params.isServerRefusal - the server did refuse the request
 * @param {boolean} params.isLiveCreditExhausted
 * @param {boolean} params.canBuyLivePack
 * @param {{ count: number, minutes: number, isPartial: boolean, remaining: number }|null} [params.filesOverCredit]
 *   the files need more minutes than what is left, some being left
 * @returns {{ messages: object[], action: string|null, packKind: string|null }|null}
 *   action: "buy_pack" | "plans" | "contact_admin" | null
 */
export function computeSourceNotice(params) {
  const { source, refusal, isServerRefusal } = params
  if (source === "session") return null
  if (isServerRefusal) return computeRefusalNotice(params)
  if (source !== "file" || !refusal) return computeAvailabilityNotice(params)
  const notice = computeRefusalNotice(params)
  return params.filesOverCredit
    ? {
        ...notice,
        messages: [
          computeFilesOverCreditMessage(params.filesOverCredit),
          ...notice.messages.slice(1),
        ],
      }
    : notice
}

function computeFilesOverCreditMessage({
  count,
  minutes,
  isPartial,
  remaining,
}) {
  const key = computeFilesOverCreditKey(count, isPartial)
  return {
    key: `transcription_create.credit.${key}`,
    params: {
      count,
      duration: formatMinutesDuration(minutes),
      remaining: formatMinutesDuration(remaining),
    },
  }
}

function computeFilesOverCreditKey(count, isPartial) {
  if (count === 1) return "file_over_credit"
  return isPartial ? "files_over_credit_partial" : "files_over_credit"
}

function computeRefusalNotice({ refusal, refusedCapability }) {
  return {
    messages: refusal.messages,
    action: refusal.action,
    packKind:
      refusedCapability === IMPORT_CAPABILITY ? "transcription" : "live",
  }
}

function computeAvailabilityNotice(params) {
  return params.source === "file"
    ? computeFileAvailabilityNotice(params)
    : computeRecordingAvailabilityNotice(params)
}

function computeFileAvailabilityNotice({ timingAvailability }) {
  return timingAvailability.offline ? null : NO_ENGINE_NOTICE
}

// Nothing possible whatever the timing, otherwise what the chosen timing lacks.
// For a recording, `refusal` means no post-recording minute is left.
function computeRecordingAvailabilityNotice(params) {
  const { refusal, timingAvailability, isLiveCreditExhausted } = params
  const isNothingAtLevel =
    !timingAvailability.live &&
    !timingAvailability.offline &&
    !isLiveCreditExhausted &&
    !refusal
  switch (true) {
    case isLiveCreditExhausted && Boolean(refusal):
      return computeNoMinuteNotice(params)
    case isNothingAtLevel:
      return NO_ENGINE_NOTICE
    case isLiveRequested(params) && !timingAvailability.live:
      return isLiveCreditExhausted
        ? computeLiveExhaustedNotice(params)
        : LIVE_UNAVAILABLE_NOTICE
    case isOfflineRequested(params) && !timingAvailability.offline:
      return refusal
        ? computePostRecordingExhaustedNotice(params)
        : OFFLINE_UNAVAILABLE_NOTICE
    default:
      return null
  }
}

function computePostRecordingExhaustedNotice({ refusal }) {
  return {
    messages: [
      { key: "transcription_create.credit.post_recording_exhausted" },
      ...refusal.messages.slice(1),
    ],
    action: refusal.action,
    packKind: "transcription",
  }
}

// No plan to offer here: minutes of any kind can only be bought as packs.
function computeNoMinuteNotice({ canBuyLivePack }) {
  return {
    messages: withAdminContact(
      { key: "transcription_create.credit.both_exhausted" },
      canBuyLivePack,
    ),
    action: canBuyLivePack ? "buy_pack" : null,
    packKind: null,
  }
}

function computeLiveExhaustedNotice({ canBuyLivePack }) {
  return {
    messages: withAdminContact(
      { key: "transcription_create.credit.live_exhausted" },
      canBuyLivePack,
    ),
    action: canBuyLivePack ? "buy_pack" : null,
    packKind: "live",
  }
}

function withAdminContact(message, canBuy) {
  return canBuy ? [message] : [message, CONTACT_ADMIN_MESSAGE]
}

const NO_ENGINE_NOTICE = {
  messages: [{ key: "conversation.transcription.no_model_for_level" }],
  action: null,
  packKind: null,
}

const LIVE_UNAVAILABLE_NOTICE = {
  messages: [{ key: "transcription_create.credit.live_unavailable" }],
  action: null,
  packKind: null,
}

const OFFLINE_UNAVAILABLE_NOTICE = {
  messages: [{ key: "transcription_create.credit.offline_unavailable" }],
  action: null,
  packKind: null,
}
