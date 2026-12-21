import test from "ava"
import { computeVoiceCollectionItems } from "../computeVoiceCollectionItems.js"

const t = (key) => `t:${key}`

test("puts the organization collection first, under its fixed name", (t2) => {
  t2.deepEqual(
    computeVoiceCollectionItems(
      [
        { _id: "board", type: "custom", name: "Board", description: "Members" },
        { _id: "org", type: "organization", name: "stored name" },
      ],
      t,
    ),
    [
      {
        id: "org",
        name: "t:speaker_diarization.organization_collection_name",
        description:
          "t:speaker_diarization.organization_collection_description",
      },
      { id: "board", name: "Board", description: "Members" },
    ],
  )
})
