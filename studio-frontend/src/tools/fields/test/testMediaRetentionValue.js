import test from "ava"
import { testMediaRetentionValue } from "../testMediaRetentionValue.js"

function check(value) {
  const field = { value, error: null, valid: false }
  const valid = testMediaRetentionValue(field, (key) => key)
  return { valid, field }
}

test("accepts a whole number from 1 to 120 with a unit of the retention", (t) => {
  for (const value of ["1h", "6d", "2w", "120M", "1y", " 24M "]) {
    const { valid, field } = check(value)
    t.true(valid, `value ${value}`)
    t.is(field.error, null)
  }
})

test("accepts an empty value: the retention is switched off", (t) => {
  for (const value of ["", "  ", null, undefined]) {
    t.true(check(value).valid)
  }
})

test("refuses anything else with an error on the field", (t) => {
  const refused = ["0M", "121M", "-3M", "1.5y", "sixM", "1e2d", "6m", "6s"]
  for (const value of [...refused, "M", "6", "6 months"]) {
    const { valid, field } = check(value)
    t.false(valid, `value ${value}`)
    t.is(field.error, "organisation.media_retention.value_error")
  }
})

test("clears a previous error once the value is valid", (t) => {
  const field = { value: "6M", error: "previous", valid: false }

  testMediaRetentionValue(field, (key) => key)

  t.is(field.error, null)
  t.true(field.valid)
})
