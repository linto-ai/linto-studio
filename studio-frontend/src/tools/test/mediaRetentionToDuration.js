import test from "ava"
import { mediaRetentionToDuration } from "../mediaRetentionToDuration.js"

test("writes each unit of the retention", (t) => {
  t.is(mediaRetentionToDuration({ value: 3, unit: "hour" }), "3h")
  t.is(mediaRetentionToDuration({ value: 3, unit: "day" }), "3d")
  t.is(mediaRetentionToDuration({ value: 3, unit: "week" }), "3w")
  t.is(mediaRetentionToDuration({ value: 6, unit: "month" }), "6M")
  t.is(mediaRetentionToDuration({ value: 2, unit: "year" }), "2y")
})

test("no retention gives an empty duration", (t) => {
  t.is(mediaRetentionToDuration(null), "")
  t.is(mediaRetentionToDuration(undefined), "")
})

test("an unknown unit or a missing value gives an empty duration", (t) => {
  t.is(mediaRetentionToDuration({ value: 6, unit: "minute" }), "")
  t.is(mediaRetentionToDuration({ unit: "month" }), "")
})
