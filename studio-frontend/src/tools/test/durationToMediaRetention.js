import test from "ava"
import { durationToMediaRetention } from "../durationToMediaRetention.js"

test("reads each unit of the retention", (t) => {
  t.deepEqual(durationToMediaRetention("3h"), { value: 3, unit: "hour" })
  t.deepEqual(durationToMediaRetention("3d"), { value: 3, unit: "day" })
  t.deepEqual(durationToMediaRetention("3w"), { value: 3, unit: "week" })
  t.deepEqual(durationToMediaRetention("6M"), { value: 6, unit: "month" })
  t.deepEqual(durationToMediaRetention("2y"), { value: 2, unit: "year" })
})

test("reads a count of several digits", (t) => {
  t.deepEqual(durationToMediaRetention("120M"), { value: 120, unit: "month" })
})

test("an empty duration means no retention", (t) => {
  t.is(durationToMediaRetention(""), null)
  t.is(durationToMediaRetention(null), null)
  t.is(durationToMediaRetention(undefined), null)
})
