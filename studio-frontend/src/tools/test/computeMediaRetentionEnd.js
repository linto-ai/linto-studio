import test from "ava"
import { computeMediaRetentionEnd } from "../computeMediaRetentionEnd.js"

const NOW = new Date(2026, 10, 26, 15, 30)

function end(value, unit, now = NOW) {
  return computeMediaRetentionEnd({ value, unit }, now)
}

test("adds each unit of the retention", (t) => {
  t.deepEqual(end(3, "hour"), new Date(2026, 10, 26, 18, 30))
  t.deepEqual(end(30, "day"), new Date(2026, 11, 26, 15, 30))
  t.deepEqual(end(2, "week"), new Date(2026, 11, 10, 15, 30))
  t.deepEqual(end(6, "month"), new Date(2027, 4, 26, 15, 30))
  t.deepEqual(end(2, "year"), new Date(2028, 10, 26, 15, 30))
})

test("a month keeps the last day of a shorter month", (t) => {
  const endOfJanuary = new Date(2027, 0, 31, 10, 0)

  t.deepEqual(end(1, "month", endOfJanuary), new Date(2027, 1, 28, 10, 0))
  t.deepEqual(end(3, "month", endOfJanuary), new Date(2027, 3, 30, 10, 0))
})

test("a year from the 29th of February ends on the 28th", (t) => {
  const leapDay = new Date(2028, 1, 29, 10, 0)

  t.deepEqual(end(1, "year", leapDay), new Date(2029, 1, 28, 10, 0))
})

test("does not change the date given", (t) => {
  const now = new Date(NOW)

  end(6, "month", now)

  t.deepEqual(now, NOW)
})

test("null when the retention is not a whole count of a unit", (t) => {
  for (const value of [0, -1, 1.5, NaN]) {
    t.is(end(value, "day"), null, `value ${value}`)
  }
  t.is(end(6, "minute"), null)
  t.is(end(6, undefined), null)
})
