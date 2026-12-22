import test from "ava"
import { findTagsCategory } from "../findTagsCategory.js"

test("finds the tags category whatever its case", (t) => {
  const categories = [
    { _id: "a", name: "Keywords" },
    { _id: "b", name: "TAGS" },
  ]
  t.is(findTagsCategory(categories), categories[1])
})

test("undefined without a tags category", (t) => {
  t.is(findTagsCategory([{ _id: "a", name: "Keywords" }]), undefined)
})

test("undefined for no category", (t) => {
  t.is(findTagsCategory([]), undefined)
})
