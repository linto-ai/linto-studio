import test from "ava"
import { formatFolderLocation } from "../formatFolderLocation.js"

const folders = [
  { _id: "a", name: "Alpha", parentId: null },
  { _id: "a1", name: "Child", parentId: "a" },
  { _id: "a11", name: "Grandchild", parentId: "a1" },
]

test("formatFolderLocation() lists the ancestors after the top label", (t) => {
  t.is(formatFolderLocation(folders, folders[2], "Top"), "Top › Alpha › Child")
})

test("formatFolderLocation() gives the top label for a top-level folder", (t) => {
  t.is(formatFolderLocation(folders, folders[0], "Top"), "Top")
  t.is(formatFolderLocation(folders, { name: "No parent field" }, "Top"), "Top")
})

test("formatFolderLocation() skips an unknown parent", (t) => {
  t.is(formatFolderLocation(folders, { parentId: "ghost" }, "Top"), "Top")
})
