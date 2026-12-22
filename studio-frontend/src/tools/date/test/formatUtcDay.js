import test from "ava"
import { formatUtcDay } from "../formatUtcDay.js"

test("the end of a UTC day stays on that day, whatever the local zone", (t) => {
  t.is(formatUtcDay("2030-01-31T23:59:59.999Z", "fr-FR"), "31 janv. 2030")
  t.is(formatUtcDay("2030-01-31T23:59:59.999Z", "en-US"), "Jan 31, 2030")
})

test("empty or invalid input gives an empty string", (t) => {
  t.is(formatUtcDay(null), "")
  t.is(formatUtcDay("not a date"), "")
})
