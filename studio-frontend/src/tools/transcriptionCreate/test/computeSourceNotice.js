import test from "ava"
import { computeSourceNotice } from "../computeSourceNotice.js"

const ALL_AVAILABLE = { live: true, offline: true }
const NO_LIVE = { live: false, offline: true }
const NO_OFFLINE = { live: true, offline: false }
const NOTHING_AVAILABLE = { live: false, offline: false }

const importRefusal = {
  messages: [{ key: "billing.refusal.import_exhausted" }],
  action: "buy_pack",
}

function notice(params) {
  return computeSourceNotice({
    source: "microphone",
    timing: "both",
    timingAvailability: ALL_AVAILABLE,
    refusal: null,
    refusedCapability: undefined,
    isServerRefusal: false,
    isLiveCreditExhausted: false,
    canBuyLivePack: true,
    ...params,
  })
}

function firstKey(result) {
  return result.messages[0].key
}

test("nothing limits the transcription: no notice", (t) => {
  t.is(notice({}), null)
  t.is(notice({ source: "file" }), null)
})

test("a session has no notice, even without any minute", (t) => {
  t.is(notice({ source: "session", refusal: importRefusal }), null)
})

test("recording, live exhausted: offers a live pack when live is chosen", (t) => {
  function noticeFor(timing) {
    return notice({
      timing,
      isLiveCreditExhausted: true,
      timingAvailability: NO_LIVE,
    })
  }
  const result = noticeFor("live")
  t.is(firstKey(result), "transcription_create.credit.live_exhausted")
  t.is(result.action, "buy_pack")
  t.is(result.packKind, "live")
  t.is(firstKey(noticeFor("both")), firstKey(result))
  t.is(noticeFor("offline"), null)
})

test("recording, post-recording exhausted: follows the refusal when chosen", (t) => {
  const params = {
    refusal: {
      messages: [
        { key: "billing.refusal.import_exhausted" },
        { key: "billing.refusal.contact_admin" },
      ],
      action: "contact_admin",
    },
    refusedCapability: "import.minutes",
    timingAvailability: NO_OFFLINE,
  }
  t.deepEqual(notice({ ...params, timing: "offline" }), {
    messages: [
      { key: "transcription_create.credit.post_recording_exhausted" },
      { key: "billing.refusal.contact_admin" },
    ],
    action: "contact_admin",
    packKind: "transcription",
  })
  t.truthy(notice({ ...params, timing: "both" }))
  t.is(notice({ ...params, timing: "live" }), null)
})

test("recording, nothing left: one message, any pack, whatever the timing", (t) => {
  const result = notice({
    timing: "offline",
    refusal: importRefusal,
    isLiveCreditExhausted: true,
    timingAvailability: NOTHING_AVAILABLE,
  })
  t.is(firstKey(result), "transcription_create.credit.both_exhausted")
  t.is(result.action, "buy_pack")
  t.is(result.packKind, null)
})

test("recording, can't buy live minutes: told to ask an admin", (t) => {
  const result = notice({
    isLiveCreditExhausted: true,
    canBuyLivePack: false,
    timingAvailability: NO_LIVE,
  })
  t.deepEqual(result.messages, [
    { key: "transcription_create.credit.live_exhausted" },
    { key: "billing.refusal.contact_admin" },
  ])
  t.is(result.action, null)
})

test("file, no minute left: the refusal blocks", (t) => {
  const result = notice({
    source: "file",
    refusal: importRefusal,
    refusedCapability: "import.minutes",
  })
  t.is(firstKey(result), "billing.refusal.import_exhausted")
  t.is(result.packKind, "transcription")
})

test("files longer than what is left: says it, keeps the rest of the refusal", (t) => {
  const result = notice({
    source: "file",
    refusal: {
      messages: [
        { key: "billing.refusal.import_too_long" },
        { key: "billing.refusal.contact_admin" },
      ],
      action: "contact_admin",
    },
    refusedCapability: "import.minutes",
    filesOverCredit: {
      count: 3,
      minutes: 130,
      isPartial: false,
      remaining: 90,
    },
  })
  t.deepEqual(result.messages, [
    {
      key: "transcription_create.credit.files_over_credit",
      params: { count: 3, duration: "2 h 10 min", remaining: "1 h 30 min" },
    },
    { key: "billing.refusal.contact_admin" },
  ])
})

test("the message follows the number of files and what is known", (t) => {
  function keyFor(count, isPartial) {
    return firstKey(
      notice({
        source: "file",
        refusal: importRefusal,
        filesOverCredit: { count, minutes: 130, isPartial, remaining: 90 },
      }),
    )
  }
  t.is(keyFor(1, false), "transcription_create.credit.file_over_credit")
  t.is(keyFor(2, false), "transcription_create.credit.files_over_credit")
  t.is(keyFor(2, true), "transcription_create.credit.files_over_credit_partial")
})

test("a file ignores the live minutes", (t) => {
  t.is(notice({ source: "file", isLiveCreditExhausted: true }), null)
})

test("server refusal: shown as is and blocks, for any source", (t) => {
  const refusal = {
    messages: [{ key: "billing.refusal.live_credit" }],
    action: "buy_pack",
  }
  const result = notice({
    refusal,
    refusedCapability: "live.minutes",
    isServerRefusal: true,
  })
  t.is(firstKey(result), "billing.refusal.live_credit")
  t.is(result.packKind, "live")
})

test("no engine at this security level: nothing to buy, whatever the timing", (t) => {
  const result = notice({
    timing: "live",
    timingAvailability: NOTHING_AVAILABLE,
  })
  t.is(firstKey(result), "conversation.transcription.no_model_for_level")
  t.is(result.action, null)
  t.is(
    firstKey(notice({ source: "file", timingAvailability: NO_OFFLINE })),
    "conversation.transcription.no_model_for_level",
  )
})

test("no profile without credit issue: only when live is chosen", (t) => {
  function noticeFor(timing) {
    return notice({ timing, timingAvailability: NO_LIVE })
  }
  t.is(
    firstKey(noticeFor("live")),
    "transcription_create.credit.live_unavailable",
  )
  t.is(
    firstKey(noticeFor("both")),
    "transcription_create.credit.live_unavailable",
  )
  t.is(noticeFor("offline"), null)
})

test("no service without credit issue: only when post-recording is chosen", (t) => {
  function noticeFor(timing) {
    return notice({ timing, timingAvailability: NO_OFFLINE })
  }
  t.is(
    firstKey(noticeFor("offline")),
    "transcription_create.credit.offline_unavailable",
  )
  t.is(
    firstKey(noticeFor("both")),
    "transcription_create.credit.offline_unavailable",
  )
  t.is(noticeFor("live"), null)
})

test("a file ignores the live timing", (t) => {
  t.is(notice({ source: "file", timingAvailability: NO_LIVE }), null)
})
