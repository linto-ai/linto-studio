const MongoModel = require(`../../model`)
const MongoDriver = require(`../../driver`)

const moment = require("moment")

// Editor (lock+save) write path, backed by the conversations collection.
class ConversationEditorModel extends MongoModel {
  constructor() {
    super("conversations")
  }

  /**
   * editorVersion of a conversation and its children/grandchildren, keyed by
   * conversationId. Missing field means 0. Throws on DB error.
   */
  async getFamilyEditorVersions(conversationId) {
    const collection = MongoDriver.constructor.db.collection(this.collection)
    const projection = { editorVersion: 1, "type.child_conversations": 1 }

    const parent = await collection.findOne(
      { _id: this.getObjectId(conversationId) },
      { projection },
    )
    if (!parent) return {}
    const versions = { [conversationId]: parent.editorVersion ?? 0 }

    const childIds = parent.type?.child_conversations ?? []
    if (childIds.length === 0) return versions
    const children = await collection
      .find(
        { _id: { $in: childIds.map((id) => this.getObjectId(id)) } },
        { projection },
      )
      .toArray()

    const grandchildIds = []
    for (const child of children) {
      versions[child._id.toString()] = child.editorVersion ?? 0
      grandchildIds.push(...(child.type?.child_conversations ?? []))
    }
    if (grandchildIds.length > 0) {
      const grandchildren = await collection
        .find(
          { _id: { $in: grandchildIds.map((id) => this.getObjectId(id)) } },
          { projection: { editorVersion: 1 } },
        )
        .toArray()
      for (const grandchild of grandchildren) {
        versions[grandchild._id.toString()] = grandchild.editorVersion ?? 0
      }
    }
    return versions
  }

  /**
   * Save one edited turn. Field-level $set so fields this write doesn't own
   * (raw_segment, lang) survive, and editorVersion is bumped in the same
   * atomic write. Returns null when the conversation or turn no longer exists.
   * lastUpdate is the exact last_update string written, for the broadcast.
   * @returns {Promise<{version:number, lastUpdate:string}|null>}
   */
  async updateEditorTurn(
    conversationId,
    turnId,
    { segment, words, stime, etime },
  ) {
    const lastUpdate = moment().format()
    const set = {
      "text.$.segment": segment,
      "text.$.words": words,
      last_update: lastUpdate,
    }
    if (stime !== undefined) set["text.$.stime"] = stime
    if (etime !== undefined) set["text.$.etime"] = etime

    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        { _id: this.getObjectId(conversationId), "text.turn_id": turnId },
        { $set: set, $inc: { editorVersion: 1 } },
        {
          returnDocument: "after",
          projection: { editorVersion: 1 },
          includeResultMetadata: false,
        },
      )
    return result ? { version: result.editorVersion, lastUpdate } : null
  }

  /**
   * Replace one turn by its two halves in a single atomic pipeline update
   * that also bumps editorVersion. Returns null when the conversation or
   * turn no longer exists.
   * @returns {Promise<{version:number, lastUpdate:string}|null>}
   */
  async splitEditorTurn(conversationId, turnId, leftTurn, rightTurn) {
    const lastUpdate = moment().format()
    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        { _id: this.getObjectId(conversationId), "text.turn_id": turnId },
        [
          {
            $set: {
              text: {
                $let: {
                  vars: { idx: { $indexOfArray: ["$text.turn_id", turnId] } },
                  in: {
                    $concatArrays: [
                      { $slice: ["$text", "$$idx"] },
                      // $literal: transcribed text can start with "$", store
                      // it verbatim.
                      { $literal: [leftTurn, rightTurn] },
                      // Position past the end yields []; $size keeps the
                      // count argument positive.
                      {
                        $slice: [
                          "$text",
                          { $add: ["$$idx", 1] },
                          { $size: "$text" },
                        ],
                      },
                    ],
                  },
                },
              },
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "after",
          projection: { editorVersion: 1 },
          includeResultMetadata: false,
        },
      )
    return result ? { version: result.editorVersion, lastUpdate } : null
  }

  /**
   * Replace two adjacent turns by their merged result. Adjacency is part of
   * the filter ($expr): if the array changed concurrently nothing is written.
   * Returns null when the pair is gone or no longer adjacent.
   * @returns {Promise<{version:number, lastUpdate:string}|null>}
   */
  async mergeEditorTurns(
    conversationId,
    firstTurnId,
    secondTurnId,
    mergedTurn,
  ) {
    const lastUpdate = moment().format()
    const adjacencyExpr = {
      $let: {
        vars: { idx: { $indexOfArray: ["$text.turn_id", firstTurnId] } },
        in: {
          $and: [
            { $gte: ["$$idx", 0] },
            {
              $eq: [
                { $arrayElemAt: ["$text.turn_id", { $add: ["$$idx", 1] }] },
                secondTurnId,
              ],
            },
          ],
        },
      },
    }
    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        { _id: this.getObjectId(conversationId), $expr: adjacencyExpr },
        [
          {
            $set: {
              text: {
                $let: {
                  vars: {
                    idx: { $indexOfArray: ["$text.turn_id", firstTurnId] },
                  },
                  in: {
                    $concatArrays: [
                      { $slice: ["$text", "$$idx"] },
                      // $literal: transcribed text can start with "$", store
                      // it verbatim.
                      { $literal: [mergedTurn] },
                      // Position past the end yields []; $size keeps the
                      // count argument positive.
                      {
                        $slice: [
                          "$text",
                          { $add: ["$$idx", 2] },
                          { $size: "$text" },
                        ],
                      },
                    ],
                  },
                },
              },
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "after",
          projection: { editorVersion: 1 },
          includeResultMetadata: false,
        },
      )
    return result ? { version: result.editorVersion, lastUpdate } : null
  }

  /**
   * Assign a speaker to a turn in one atomic pipeline that also maintains
   * the speakers array (added when new, dropped when no longer referenced)
   * and bumps editorVersion. Returns null when the conversation or turn no
   * longer exists.
   *
   * returnDocument "before" (not "after"): the pre-image gives us the
   * turn's previous speaker and the current undo head in the SAME atomic
   * op as the mutation — same reasoning as renameEditorSpeaker /
   * replaceEditorSpeaker (see EditorHandler/handlers/onUpdateTurnSpeaker.js).
   * Reading undoHead separately, before this write, left a race window
   * spanning the whole handler where a concurrent mutation could move the
   * head first and silently strand the recorded revision unreachable.
   * assignedSpeaker is the speaker entry the turn now points at: the stored
   * one when it already existed (only inserted when absent), else `speaker`.
   * @returns {Promise<{version:number, lastUpdate:string, previousSpeaker:object|undefined, assignedSpeaker:object, undoHead:import("mongodb").ObjectId|null}|null>}
   */
  async updateEditorTurnSpeaker(conversationId, turnId, speaker) {
    const lastUpdate = moment().format()
    const before = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        { _id: this.getObjectId(conversationId), "text.turn_id": turnId },
        [
          {
            $set: {
              text: {
                $map: {
                  input: "$text",
                  as: "t",
                  in: {
                    $cond: [
                      { $eq: ["$$t.turn_id", turnId] },
                      {
                        $mergeObjects: [
                          "$$t",
                          // $literal: never evaluate the injected id.
                          { $literal: { speaker_id: speaker.speaker_id } },
                        ],
                      },
                      "$$t",
                    ],
                  },
                },
              },
            },
          },
          {
            // Runs on the updated text: ensure the new speaker, then keep
            // only referenced speakers.
            $set: {
              speakers: {
                $filter: {
                  input: {
                    $concatArrays: [
                      { $ifNull: ["$speakers", []] },
                      {
                        $cond: [
                          {
                            $in: [
                              speaker.speaker_id,
                              { $ifNull: ["$speakers.speaker_id", []] },
                            ],
                          },
                          [],
                          // $literal: speaker_name is user input, store it
                          // verbatim.
                          { $literal: [speaker] },
                        ],
                      },
                    ],
                  },
                  as: "s",
                  cond: { $in: ["$$s.speaker_id", "$text.speaker_id"] },
                },
              },
            },
          },
          {
            $set: {
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "before",
          projection: { editorVersion: 1, text: 1, speakers: 1, undoHead: 1 },
          includeResultMetadata: false,
        },
      )
    if (!before) return null
    const previousSpeakerId = (before.text || []).find(
      (t) => t.turn_id === turnId,
    )?.speaker_id
    return {
      version: (before.editorVersion ?? 0) + 1,
      lastUpdate,
      previousSpeaker: (before.speakers || []).find(
        (s) => s.speaker_id === previousSpeakerId,
      ),
      assignedSpeaker:
        (before.speakers || []).find(
          (s) => s.speaker_id === speaker.speaker_id,
        ) ?? speaker,
      undoHead: before.undoHead ?? null,
    }
  }

  /**
   * Remove one turn and drop unreferenced speakers, atomically. The filter
   * requires a second turn to exist: the track's last turn cannot be deleted.
   * Returns null when the conversation or turn is gone, or on the last turn.
   * @returns {Promise<{version:number, lastUpdate:string}|null>}
   */
  async deleteEditorTurn(conversationId, turnId) {
    const lastUpdate = moment().format()
    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        {
          _id: this.getObjectId(conversationId),
          "text.turn_id": turnId,
          "text.1": { $exists: true },
        },
        [
          {
            $set: {
              text: {
                $filter: {
                  input: "$text",
                  as: "t",
                  cond: { $ne: ["$$t.turn_id", turnId] },
                },
              },
            },
          },
          {
            // Runs on the UPDATED text: drop speakers referencing nothing.
            $set: {
              speakers: {
                $filter: {
                  input: { $ifNull: ["$speakers", []] },
                  as: "s",
                  cond: { $in: ["$$s.speaker_id", "$text.speaker_id"] },
                },
              },
            },
          },
          {
            $set: {
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "after",
          projection: { editorVersion: 1 },
          includeResultMetadata: false,
        },
      )
    return result ? { version: result.editorVersion, lastUpdate } : null
  }

  /**
   * Rename a speaker of ONE conversation (track). editorVersion bumped in
   * the same write. Throws on DB error.
   *
   * returnDocument "before" (not "after"): the pre-image gives us the
   * previous name and the current undo head in the SAME atomic op — the
   * new version is then just before+1, no extra read needed (see
   * recordSpeakerRevision, EditorHandler/handlers/onRenameSpeaker.js).
   *
   * `defined` is false only when an undo brings a placeholder name back; a
   * user rename always passes true. previousDefined follows the same rule
   * as everywhere else: only an explicit false is a placeholder.
   * @returns {Promise<{version: number, lastUpdate: string, previousName: string, previousDefined: boolean, undoHead: import("mongodb").ObjectId|null}|null>}
   *   null when the conversation or the speaker no longer exists.
   */
  async renameEditorSpeaker(conversationId, speakerId, name, defined) {
    const lastUpdate = moment().format()
    const before = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        {
          _id: this.getObjectId(conversationId),
          "speakers.speaker_id": speakerId,
        },
        {
          $set: {
            "speakers.$.speaker_name": name,
            "speakers.$.defined": defined,
            last_update: lastUpdate,
          },
          $inc: { editorVersion: 1 },
        },
        {
          returnDocument: "before",
          // Positional projection: "speakers.$" resolves against the query
          // filter above, so it still targets the matched element in the
          // pre-image even though we're asking for "before".
          projection: { editorVersion: 1, "speakers.$": 1, undoHead: 1 },
          includeResultMetadata: false,
        },
      )
    if (!before) return null
    return {
      version: (before.editorVersion ?? 0) + 1,
      lastUpdate,
      previousName: before.speakers[0].speaker_name,
      previousDefined: before.speakers[0].defined !== false,
      undoHead: before.undoHead ?? null,
    }
  }

  /**
   * Swap the track's undo head to `newHead`, but only if it is STILL
   * `currentHead` — the single atomic check that makes this safe against ANY
   * concurrent write racing it: undo(revisionId) against a second undo of the
   * same revision or a fresher mutation (one wins, the other gets no match),
   * redo the same way, and a plain new mutation appending onto the chain
   * (recordSpeakerRevision) against a concurrent undo/redo/mutation moving
   * the head out from under it. There is no separate unconditional
   * "advance" — every write to undoHead goes through this one gate.
   * @returns {Promise<boolean>} true when the swap happened.
   */
  async swapConversationUndoHead(conversationId, currentHead, newHead) {
    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .updateOne(
        { _id: this.getObjectId(conversationId), undoHead: currentHead },
        { $set: { undoHead: newHead } },
      )
    return result.matchedCount === 1
  }

  /**
   * Reassign every turn of a speaker to another and drop the replaced
   * speaker, in one atomic pipeline that also bumps editorVersion. Returns
   * null when the conversation or either speaker no longer exists.
   *
   * returnDocument "before": the pre-image gives us fromSpeaker's own record
   * and the EXACT turn ids this write is about to move, in the same atomic
   * op the mutation runs in — no separate pre-read, so no race window where
   * a turn reassigned onto fromSpeakerId in between would be moved by this
   * pipeline (it operates on live data) but missing from the undo snapshot
   * (see recordSpeakerRevision, EditorHandler/handlers/onReplaceSpeaker.js).
   * @returns {Promise<{version:number, lastUpdate:string, fromSpeaker:object, turnIds:string[], undoHead:import("mongodb").ObjectId|null}|null>}
   */
  async replaceEditorSpeaker(conversationId, fromSpeakerId, toSpeakerId) {
    const lastUpdate = moment().format()
    const before = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        {
          _id: this.getObjectId(conversationId),
          $and: [
            { speakers: { $elemMatch: { speaker_id: fromSpeakerId } } },
            { speakers: { $elemMatch: { speaker_id: toSpeakerId } } },
          ],
        },
        [
          {
            $set: {
              text: {
                $map: {
                  input: "$text",
                  as: "t",
                  in: {
                    $cond: [
                      { $eq: ["$$t.speaker_id", fromSpeakerId] },
                      {
                        $mergeObjects: [
                          "$$t",
                          // $literal: never evaluate the injected id.
                          { $literal: { speaker_id: toSpeakerId } },
                        ],
                      },
                      "$$t",
                    ],
                  },
                },
              },
            },
          },
          {
            $set: {
              speakers: {
                $filter: {
                  input: { $ifNull: ["$speakers", []] },
                  as: "s",
                  cond: { $ne: ["$$s.speaker_id", fromSpeakerId] },
                },
              },
            },
          },
          {
            $set: {
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "before",
          projection: { editorVersion: 1, text: 1, speakers: 1, undoHead: 1 },
          includeResultMetadata: false,
        },
      )
    if (!before) return null
    return {
      version: (before.editorVersion ?? 0) + 1,
      lastUpdate,
      fromSpeaker: (before.speakers || []).find((s) => s.speaker_id === fromSpeakerId),
      turnIds: (before.text || [])
        .filter((t) => t.speaker_id === fromSpeakerId)
        .map((t) => t.turn_id),
      undoHead: before.undoHead ?? null,
    }
  }

  /**
   * Undo of replaceEditorSpeaker: resurrect `fromSpeaker` and reassign back
   * exactly `turnIds` (captured by the caller BEFORE the original replace
   * ran — not "every turn currently on toSpeakerId", which would also grab
   * turns toSpeakerId already had of its own). Only turns still pointing at
   * toSpeakerId move — a defense-in-depth check, since the undo head swap
   * already guarantees nothing else touched this pair since.
   * Returns null when the conversation is gone or fromSpeaker already exists
   * (defensive no-op against a duplicate apply).
   * @returns {Promise<{version:number, lastUpdate:string}|null>}
   */
  async restoreReplacedSpeaker(conversationId, fromSpeaker, toSpeakerId, turnIds) {
    const lastUpdate = moment().format()
    const result = await MongoDriver.constructor.db
      .collection(this.collection)
      .findOneAndUpdate(
        {
          _id: this.getObjectId(conversationId),
          "speakers.speaker_id": { $ne: fromSpeaker.speaker_id },
        },
        [
          {
            $set: {
              text: {
                $map: {
                  input: "$text",
                  as: "t",
                  in: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$$t.speaker_id", toSpeakerId] },
                          { $in: ["$$t.turn_id", turnIds] },
                        ],
                      },
                      {
                        $mergeObjects: [
                          "$$t",
                          // $literal: never evaluate the injected id.
                          { $literal: { speaker_id: fromSpeaker.speaker_id } },
                        ],
                      },
                      "$$t",
                    ],
                  },
                },
              },
            },
          },
          {
            $set: {
              speakers: {
                $concatArrays: [
                  { $ifNull: ["$speakers", []] },
                  // $literal: speaker_name is user input, store it verbatim.
                  { $literal: [fromSpeaker] },
                ],
              },
            },
          },
          {
            $set: {
              editorVersion: { $add: [{ $ifNull: ["$editorVersion", 0] }, 1] },
              last_update: lastUpdate,
            },
          },
        ],
        {
          returnDocument: "after",
          projection: { editorVersion: 1 },
          includeResultMetadata: false,
        },
      )
    return result ? { version: result.editorVersion, lastUpdate } : null
  }
}

module.exports = new ConversationEditorModel()
