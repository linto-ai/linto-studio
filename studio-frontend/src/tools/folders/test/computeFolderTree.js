import test from "ava"
import { computeFolderTree } from "../computeFolderTree.js"

const folders = [
  { _id: "b", name: "beta", conversationCount: 1 },
  { _id: "a", name: "Alpha", parentId: null, conversationCount: 2 },
  { _id: "a2", name: "Zulu", parentId: "a", conversationCount: 3 },
  { _id: "a1", name: "echo", parentId: "a" },
  { _id: "a1x", name: "Deep", parentId: "a1", conversationCount: 4 },
]

test("computeFolderTree() nests the folders and sorts them by name", (t) => {
  const tree = computeFolderTree(folders)
  t.deepEqual(
    tree.map((node) => node._id),
    ["a", "b"],
  )
  t.deepEqual(
    tree[0].children.map((node) => node._id),
    ["a1", "a2"],
  )
  t.deepEqual(
    tree[0].children[0].children.map((node) => node._id),
    ["a1x"],
  )
})

test("computeFolderTree() counts the media of the sub-folders", (t) => {
  const [alpha, beta] = computeFolderTree(folders)
  t.is(alpha.conversationCount, 2 + 3 + 4)
  t.is(alpha.children[0].conversationCount, 4)
  t.is(beta.conversationCount, 1)
})

test("computeFolderTree() makes a folder with an unknown parent a root", (t) => {
  const tree = computeFolderTree([
    { _id: "orphan", name: "Orphan", parentId: "hidden" },
  ])
  t.deepEqual(
    tree.map((node) => node._id),
    ["orphan"],
  )
})

test("computeFolderTree() leaves the given folders untouched", (t) => {
  const input = [
    { _id: "p", name: "Parent", conversationCount: 1 },
    { _id: "c", name: "Child", parentId: "p", conversationCount: 1 },
  ]
  computeFolderTree(input)
  t.is(input[0].conversationCount, 1)
  t.false("children" in input[0])
})
