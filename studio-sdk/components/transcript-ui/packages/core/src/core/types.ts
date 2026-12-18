import type { Component, ComputedRef, Ref, ShallowRef } from "vue"
import type { DownloadFormat } from "@linto-ai/transcript-ui-ui"
import type {
  AudioSource,
  Channel,
  EditorDocument,
  Speaker,
  Turn,
  Word,
} from "../types/editor"

// ── Capabilities ────────────────────────────────────────────────────────

/** What the reader may do with the reports (llm-services plugin). Separate
 *  permissions rather than levels: a host can offer forcing a generation
 *  without editing (e.g. a phone app). */
export interface SummaryCapabilities {
  /** Generate a report that is missing or out of date. */
  generate: boolean
  /** Edit and save a report by hand. */
  edit: boolean
  /** Generate again a report that is already up to date. */
  forceGenerate: boolean
}

export interface CoreCapabilities {
  text: "edit" | "view"
  speakers: "edit" | "view"
  /** Left unset: DEFAULT_SUMMARY_CAPABILITIES. */
  summary?: SummaryCapabilities
  /** Whether the reader may chat, once a chat plugin is installed. Left
   *  unset: "enabled". */
  chat?: "enabled" | "disabled"
}

// ── Event Map ──────────────────────────────────────────────────────────

/** Light is the default; dark redefines the colour tokens on the editor's
 *  root, under the same data-theme convention the host app uses. */
export type EditorTheme = "light" | "dark"

export interface CoreEventMap {
  /** A new document was loaded via setDocument (channels rebuilt). */
  "document:change": void
  "channel:change": { channelId: string }
  "translation:change": { channelId: string; translationId: string | null }
  /** The displayed track changed: another channel, or another track of the
   *  active channel. Follows channel:change / translation:change, so a
   *  consumer of "what is on screen" listens to this one alone. Not emitted
   *  by setDocument: read core.activeChannel once the document is set. */
  "activeTrack:change": { channelId: string; translationId: string }
  "turn:add": { turn: Turn; translationId: string }
  "turn:update": { turn: Turn; translationId: string }
  "turn:remove": { turnId: string; translationId: string }
  "speaker:update": { speaker: Speaker }
  "speaker:add": { speaker: Speaker }
  "speaker:remove": { speakerId: string }
  "scroll:top": { translationId: string }
  /** An explicit "take me to this instant" gesture that should resume
   *  follow-playback scrolling: core.audio.seekTo (click-to-read) or a
   *  click/drag on the player's waveform. */
  "audio:seek": { time: number }
  "translation:sync": { translationId: string }
  "channel:sync": { channelId: string }
  "channel:reset": { channelId: string }
  "watermark:display": { display: boolean }
  "watermark:pin": { pinned: boolean }
  "subtitle:visible": { visible: boolean; height: number }
  /** The user showed or hid the partials. The editor does not remember it —
   *  a host that wants the choice to survive a reload listens here and
   *  passes it back as the live plugin's partialsVisible option. */
  "partials:visible": { visible: boolean }
  /** The reading size of the transcript changed. The editor does not
   *  remember it — a host that wants the preference to survive a reload
   *  listens here and restores it into core.transcriptFontSize. */
  "transcript:fontSize": { fontSize: number }
  /** The editor switched theme. The editor applies it to itself; a host
   *  that wants its own chrome to follow listens here (studio-frontend
   *  sets html[data-theme] from it). */
  "theme:change": { theme: EditorTheme }
  /** The sidebar drawer was opened or closed — by the built-in header,
   *  by the drawer's own close button, by a channel change, or by the
   *  host calling setSidebarOpen. A host rendering its own header (see
   *  TranscriptUI's no-header) listens to this to keep its button in
   *  sync, since it is not the only thing that moves the drawer. */
  "sidebar:open": { open: boolean }
  /** The viewport crossed the phone-width breakpoint. Same information as
   *  core.isMobile, pushed: a host that can't subscribe to a Vue 3 ref (a
   *  Vue 2 app, or plain JS around the web component) follows this to show
   *  or hide its own sidebar button. */
  "viewport:change": { isMobile: boolean }
  "llmService:regenerate": { id: string }
  "llmService:export": { id: string }
  "llmService:active": { id: string | null }
  "llmService:selectVersion": { id: string; versionNumber: number }
  "llmService:saveVersion": { id: string; content: string }
  "llmService:selectGeneration": { id: string; generationId: string }
  "verbatim:export": { format: string }
  /** A search match should be brought into view: the reader stepped to it,
   *  or a new query landed on it. The transcription panel scrolls to it. */
  "search:reveal": { match: SearchMatch }
  "chat:loadSessions": void
  "chat:createSession": void
  "chat:loadSession": { sessionId: string }
  "chat:deleteSession": { sessionId: string }
  "chat:renameSession": { sessionId: string; title: string }
  "chat:send": { content: string }
  /** The action button of an error message (see ChatMessageError) was clicked. */
  "chat:errorAction": { messageId: string; actionId: string }
  destroy: void
}

export type TurnEventKey = "turn:add" | "turn:update" | "turn:remove"

// ── Stores ─────────────────────────────────────────────────────────────

/** Which language track this is, within its channel — the "translation-ness"
 *  of a turn list. Consumers that only route or label tracks (live plugin,
 *  selectors) depend on this, never on the turns. */
export interface TranslationInfo {
  readonly id: string
  readonly languages: string[]
  readonly isSource: boolean
}

/** Read-only surface of a translation — satisfied by both real and virtual stores. */
export interface ReadableTranslation extends TranslationInfo {
  readonly audio?: AudioSource
  readonly turns: Readonly<Ref<Turn[]>>
  getTurn(turnId: string): Turn | undefined
}

/** Mutable ordered list of speech turns, identified. What the transcription
 *  editor edits — it doesn't know (or care) which language track it is. */
export interface TurnStore {
  readonly id: string
  readonly turns: Readonly<Ref<Turn[]>>
  /** Epoch ms of the last server-side modification of this track (host- or
   *  broadcast-pushed). */
  readonly lastModifiedAt: Ref<number | null>
  /** Move lastModifiedAt forward only: null, non-finite, or older-or-equal
   *  timestamps are ignored (server reads and broadcasts can arrive out of
   *  order; a modification never makes the transcription older). */
  advanceLastModifiedAt(ts: number | null): void
  addTurn(turn: Turn): void
  prependTurns(turns: Turn[]): void
  updateTurn(turnId: string, patch: Partial<Turn>): void
  removeTurn(turnId: string): void
  updateWords(turnId: string, words: Word[]): void
  setTurns(turns: Turn[]): void
  replaceTurns(turns: Turn[]): void
  updateOrCreateTurnSilent(turn: Turn): void
  hasTurn(turnId: string): boolean
  getTurn(turnId: string): Turn | undefined
}

/** A channel's language track: a turn store situated by its track info. */
export interface TranslationStore extends TurnStore, ReadableTranslation {}

export interface ChannelStore {
  readonly id: string
  readonly name: string
  readonly description?: string
  readonly duration: number
  readonly translations: Map<string, TranslationStore>
  readonly sourceTranslation: TranslationStore
  /** Virtual bilingual "cross" translation, or null when not applicable. */
  readonly crossTranslation: ReadableTranslation | null
  /** Real tracks plus the cross entry when available — what the selector lists. */
  readonly selectableTranslations: ReadableTranslation[]
  readonly activeTranslation: ComputedRef<ReadableTranslation>
  readonly isLoadingHistory: Ref<boolean>
  readonly hasMoreHistory: Ref<boolean>
  setActiveTranslation(translationId: string | null): void
  reset(): void
  /** Detach internal subscriptions (e.g. the cross-translation relay). */
  dispose(): void
}

export interface SpeakersStore {
  readonly all: Map<string, Speaker>
  ensure(speakerId: string | null, name?: string, defined?: boolean): void
  update(speakerId: string, patch: Partial<Omit<Speaker, "id">>): void
  updateOrCreate(speaker: Speaker): void
  delete(speakerId: string): void
}

// ── Plugin ─────────────────────────────────────────────────────────────

/**
 * Named UI extension points Layout owns and knows how to place. A plugin
 * fills in the slots it's relevant to; Layout renders whatever lands there
 * via `<component :is>`, still deciding on its own when each slot shows.
 */
export type UISlot =
  | "player"
  | "chatDrawer"
  | "subtitleBanner"
  | "subtitleFullscreen"
  | "subtitlePip"
  | "llmServicePanel"
  | "noticeDialog"

export interface CorePlugin {
  name: string
  install(core: Core): (() => void) | void
  /** Vue components this plugin contributes to Layout's named slots. */
  components?: Partial<Record<UISlot, Component>>
}

// ── Store Options ───────────────────────────────────────────────────────

export interface CoreOptions {
  document?: EditorDocument
  activeChannelId?: string
  capabilities?: CoreCapabilities
  /**
   * Formats offered in the verbatim panel's download menu. The host knows
   * which export backends actually exist (docx/pdf generation, whisperx
   * alignment…) — the core doesn't assume any of them, so it stays empty by
   * default in the sense that the host owns the whole list once it supplies
   * one: every format then goes through the "verbatim:export" event for the
   * host to fulfill.
   *
   * Left unset, the core falls back to a single "txt" entry it fulfills
   * itself — no backend needed, it just joins the turns into a plain-text
   * file client-side.
   */
  verbatimFormats?: DownloadFormat[]
}

// ── Audio Plugin API ────────────────────────────────────────────────────

export interface AudioPluginApi {
  currentTime: Ref<number>
  isPlaying: Ref<boolean>
  src: ComputedRef<string | null>
  /**
   * Precomputed waveform peaks for the current source (raw amplitude values,
   * any scale — the player normalizes). Null when unavailable: the player
   * falls back to decoding the audio client-side.
   */
  waveform: Ref<number[] | null>
  /** Id of the word being played (null without word timestamps or when not playing). */
  activeWordId: Ref<string | null>
  /** Id of the turn being played (null when out of range or not playing). */
  activeTurnId: Ref<string | null>
  seekTo(time: number): void
  setSeekHandler(handler: ((time: number) => void) | null): void
  pause(): void
  setPauseHandler(handler: (() => void) | null): void
}

// ── Transcription Editor Plugin API (lock+save per-turn editing) ─────────

/** A held edit lock, as broadcast by the server. */
export interface TurnLock {
  translationId: string
  turnId: string
  userId: string
  userName: string
}

/** A saved turn, as broadcast by the server (editor:turn_updated): the
 *  retimed truth. Words are consumed positionally (no wid on the wire). */
export interface TurnUpdate {
  translationId: string
  turnId: string
  text: string
  words: Array<{
    word: string
    stime?: number
    etime?: number
    confidence?: number
  }>
  stime?: number
  etime?: number
  /** Per-translation edit version — carried, not consumed yet (resync lot). */
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
}

/** A full turn as carried by structural broadcasts (turn_split, turns_merged). */
export interface WireTurn {
  turnId: string
  text: string
  words: TurnUpdate["words"]
  stime?: number
  etime?: number
  speakerId: string | null
  language: string
}

/** A turn split in two, as broadcast by the server (editor:turn_split). */
export interface TurnSplit {
  translationId: string
  originalTurnId: string
  /** The two halves, in order — the left one keeps the original turn id. */
  turns: WireTurn[]
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
}

/** Two adjacent turns merged, as broadcast by the server (editor:turns_merged). */
export interface TurnsMerged {
  translationId: string
  /** Id the merged turn carries — the LARGER source turn's id. */
  mergedTurnId: string
  removedTurnId: string
  turn: WireTurn
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
}

/** A turn removed (the client committed an emptied text), as broadcast by
 *  the server (editor:turn_deleted). The GC consequence rides along. */
export interface TurnDeleted {
  translationId: string
  turnId: string
  removedSpeakerId?: string
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
}

/** A turn pointed at a (possibly freshly created) speaker, as broadcast by
 *  the server (editor:turn_speaker_updated). The GC consequence rides along:
 *  removedSpeakerId is set when the previous speaker lost its last turn. */
export interface TurnSpeakerUpdated {
  translationId: string
  turnId: string
  /** defined: @see Speaker.defined — absent from older servers (real name). */
  speaker: { id: string; name: string; defined?: boolean }
  removedSpeakerId?: string
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
  /** @see SpeakerRenamed.revisionId */
  revisionId?: string | null
  /** @see SpeakerRenamed.redoRevisionId */
  redoRevisionId?: string | null
}

export interface SpeakerRenamed {
  translationId: string
  speakerId: string
  name: string
  /** @see Speaker.defined — true for a user rename, the previous value for
   *  an undo (undoing "spk2" -> "Marie" brings the placeholder back).
   *  Absent from older servers: a rename means a real name. */
  defined?: boolean
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
  /** The undo cursor AFTER this broadcast (see onUndo/onRedo server-side) —
   *  a plain rename and an undo/redo replaying one are indistinguishable on
   *  the wire, and don't need to be: both just mean "the cursor is here
   *  now". Absent from broadcasts predating the undo/redo feature. */
  revisionId?: string | null
  /** The revision a redo would target FROM this new cursor, server-computed
   *  — null when there's nothing to redo to. This is server truth, not a
   *  client guess: right after a fresh mutation it's always null (nothing
   *  could already be chained onto a revision that didn't exist a moment
   *  ago), right after an undo it's the revision just undone, right after a
   *  redo it's whatever (if anything) comes next in the chain. */
  redoRevisionId?: string | null
}

/** From-speaker replaced by to-speaker on every turn — its removal is
 *  implied (it references nothing afterwards). */
export interface SpeakerReplaced {
  translationId: string
  fromSpeakerId: string
  toSpeakerId: string
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
  /** @see SpeakerRenamed.revisionId */
  revisionId?: string | null
  /** @see SpeakerRenamed.redoRevisionId */
  redoRevisionId?: string | null
}

/** Undo of a replace_speaker: fromSpeaker resurrected and turnIds moved back
 *  onto it — the mirror of SpeakerReplaced, not its opposite payload shape
 *  (fromSpeaker rides the raw stored speaker record, not just its id, since
 *  restoring it is literally re-inserting that record). Redo of the same
 *  replace_speaker re-broadcasts SpeakerReplaced, not this. */
export interface SpeakerRestored {
  translationId: string
  fromSpeaker: { speaker_id: string; speaker_name: string; defined?: boolean }
  toSpeakerId: string
  turnIds: string[]
  version?: number
  /** Server last_update of the track after this mutation. */
  lastUpdate?: string
  /** @see SpeakerRenamed.revisionId */
  revisionId?: string | null
  /** @see SpeakerRenamed.redoRevisionId */
  redoRevisionId?: string | null
}

export interface TranscriptionEditorPluginApi {
  /** Turn currently being edited (single-turn editing), null when none. */
  readonly editingTurnId: Ref<string | null>
  /** Caret offset requested for the editor when it opens. */
  readonly editingCaretOffset: Ref<number>
  /** Enter edit mode — resolves once the lock is granted (or refused: the
   *  edit mode is simply not entered). */
  beginEdit(turnId: string, caretOffset?: number): Promise<void>
  cancelEdit(): void
  /** Commit the edited text for the turn being edited and leave edit mode. */
  saveTurn(text: string): void
  /** Commit the edited text, then split the turn at `offset` (Enter gesture).
   *  The split itself lands with the server round-trip. */
  splitTurn(text: string, offset: number): void
  /** Merge two ADJACENT turns of the active track (both must be lock-free —
   *  the merge button between turns). Applied at the server broadcast. */
  mergeTurns(firstTurnId: string, secondTurnId: string): void

  // ── Speakers (no lock: atomic ops, last-write-wins) ──
  /** Point a turn at an existing speaker (speakerId) or create-and-assign
   *  one (speakerName) — exactly one of the two. */
  updateTurnSpeaker(
    turnId: string,
    target: { speakerId?: string; speakerName?: string },
  ): void
  renameSpeaker(speakerId: string, name: string): void
  /** Reassign every turn of a speaker to another (speaker merge). */
  replaceSpeaker(fromSpeakerId: string, toSpeakerId: string): void

  // ── Undo/redo (speaker mutations only — see server EditorHandler) ──
  /** True when the active translation has a speaker mutation to undo. */
  readonly canUndo: ComputedRef<boolean>
  /** True when the active translation has an undo to redo — server-computed
   *  (see SpeakerRenamed.redoRevisionId), not a client guess: stays correct
   *  across collaborators, no staleness caveat. */
  readonly canRedo: ComputedRef<boolean>
  undo(): void
  redo(): void

  // ── Server sync (host-pushed from broadcasts) ──
  /** Apply a saved turn broadcast by the server (any track, any author). */
  applyTurnUpdate(update: TurnUpdate): void
  /** Apply a turn split broadcast by the server. */
  applyTurnSplit(split: TurnSplit): void
  /** Apply a merge broadcast by the server. */
  applyTurnsMerged(merge: TurnsMerged): void
  /** Apply a deletion broadcast by the server. */
  applyTurnDeleted(deleted: TurnDeleted): void

  // ── Versions (resync safety net) ──
  /** Baseline: the version the track's freshly fetched content corresponds
   *  to — host-pushed together with the content (same backend read). */
  setTranslationVersion(translationId: string, version: number): void
  /** Reconnection check (join re-ack): refetch every loaded track the
   *  server says is ahead of what we hold. */
  reconcileVersions(versions: Record<string, number>): void
  applyTurnSpeakerUpdated(update: TurnSpeakerUpdated): void
  applySpeakerRenamed(renamed: SpeakerRenamed): void
  applySpeakerReplaced(replaced: SpeakerReplaced): void
  /** Apply an undo of replace_speaker (server event editor:speaker_restored
   *  — redo re-broadcasts applySpeakerReplaced instead, see SpeakerRestored). */
  applySpeakerRestored(restored: SpeakerRestored): void

  // ── Locks (host-pushed from server broadcasts; UI pulls per turn) ──
  /** Lock held on a turn of the ACTIVE translation, if any. */
  getTurnLock(turnId: string): { userId: string; userName: string } | undefined
  /** Full replacement — join ack and reconnection re-ack. */
  setLocks(locks: TurnLock[]): void
  setTurnLock(lock: TurnLock): void
  clearTurnLock(ref: { translationId: string; turnId: string }): void
}

// ── Subtitle Plugin API ──────────────────────────────────────────────────

export interface WatermarkToken {
  src: string
  alt?: string
}

export interface WatermarkPluginApi {
  display: Ref<boolean>
  pinned: Ref<boolean>
  content: Ref<string>
  frequency: Ref<number>
  duration: Ref<number>
  tokens: Ref<Record<string, WatermarkToken>>
  readonly: boolean
}

export interface SubtitlePluginApi {
  /** Read-only: changed through setFontSize, which keeps it in bounds. */
  fontSize: Readonly<Ref<number>>
  setFontSize(size: number): void
  /** Read-only: changed through setVisible, which also closes the detached
   *  window when hiding. */
  isVisible: Readonly<Ref<boolean>>
  setVisible(visible: boolean): void
  /** Read-only: changed through enterFullscreen and exitFullscreen, which
   *  keep it exclusive with the detached window. */
  isFullscreen: Readonly<Ref<boolean>>
  /** Closes the detached window first: the two never coexist. */
  enterFullscreen(): void
  exitFullscreen(): void
  /** Whether the browser offers Document Picture-in-Picture. */
  canDetach: boolean
  /** The picture-in-picture window the subtitles are shown in, or null. */
  detachedWindow: Readonly<Ref<Window | null>>
  /** Opens the subtitles in a picture-in-picture window. Call it straight
   *  from a click handler: the browser requires the click's activation. */
  detach(): Promise<void>
  attach(): void
  watermark?: WatermarkPluginApi
}

// ── Notice Plugin API ───────────────────────────────────────────────────

export interface NoticePluginApi {
  /** Markdown text shown in the dialog. */
  content: Ref<string>
  isOpen: Ref<boolean>
  open(): void
  close(): void
}

// ── Search Plugin API ───────────────────────────────────────────────────

/** One occurrence of the query in the displayed track. */
export interface SearchMatch {
  /** Unique within one result list: `${turnId}:${charStart}`. */
  id: string
  turnId: string
  /** Offsets into the turn's plain text (computeTurnPlainText), UTF-16
   *  code units — the same text the panel renders. */
  charStart: number
  charEnd: number
  /** Media time to cue: the start of the word holding the match, else the
   *  turn's. Null when neither is timed. */
  time: number | null
  /** A few words around the match, cut at word boundaries. */
  excerpt: { before: string; match: string; after: string }
}

export interface SearchPluginApi {
  readonly query: Readonly<Ref<string>>
  /** Matches in reading order, capped (see isTruncated). */
  readonly matches: ComputedRef<SearchMatch[]>
  /** True when the query had more matches than the list holds. */
  readonly isTruncated: ComputedRef<boolean>
  /** Index of the current match in `matches` (0 when there is none). It
   *  follows its match when the list changes (an edit adds or removes
   *  matches before it). */
  readonly currentIndex: ComputedRef<number>
  readonly currentMatch: ComputedRef<SearchMatch | null>
  /** Whether the search field is on screen. The matches are only painted
   *  (text, waveform) while it is: the reader must be able to see and clear
   *  the query that marks them. */
  readonly isVisible: Readonly<Ref<boolean>>
  /** Called by the search panel as it mounts and unmounts. Showing it
   *  reveals the current match. */
  setVisible(visible: boolean): void
  /** Replaces the query; the first match becomes current and is revealed. */
  setQuery(query: string): void
  /** Makes a match current, reveals it and cues the audio there, paused. */
  select(index: number): void
  /** select() on the next match, wrapping around. */
  next(): void
  /** select() on the previous match, wrapping around. */
  previous(): void
  clear(): void
}

// ── LLM Services Plugin API ─────────────────────────────────────────────

/** "loading": the host is fetching the state of the report (opening, or the
 *  followed track changed). Nothing to show yet, and no action either: the
 *  report may well exist. */
export type LLMServiceStatus =
  | "loading"
  | "idle"
  | "queued"
  | "processing"
  | "complete"
  | "error"

export interface LLMServiceVersion {
  versionNumber: number
  createdAt: number
}

export type LLMServiceGenerationStatus =
  | "completed"
  | "error"
  | "processing"
  | "queued"

export interface LLMServiceGeneration {
  generationId: string
  createdAt: number
  status: LLMServiceGenerationStatus
}

export interface LLMServiceInit {
  id: string
  label: string
  description?: string
  content?: string
  status?: LLMServiceStatus
  progress?: number
  phase?: string | null
  error?: string | null
  lastUpdate?: number | null
  versions?: LLMServiceVersion[]
  activeVersionNumber?: number | null
  generations?: LLMServiceGeneration[]
  currentGenerationId?: string | null
}

export interface LLMService {
  readonly id: string
  readonly label: Ref<string>
  readonly description: Ref<string | null>
  readonly content: Ref<string>
  readonly status: Ref<LLMServiceStatus>
  readonly progress: Ref<number>
  readonly phase: Ref<string | null>
  readonly error: Ref<string | null>
  readonly lastUpdate: Ref<number | null>
  readonly versions: Ref<LLMServiceVersion[]>
  readonly activeVersionNumber: Ref<number | null>
  readonly generations: Ref<LLMServiceGeneration[]>
  readonly currentGenerationId: Ref<string | null>
  readonly busy: Ref<boolean>
  readonly dirty: Ref<boolean>
}

export interface LLMServicesPluginApi {
  readonly list: Ref<LLMService[]>
  readonly activeId: Ref<string | null>
  readonly active: ComputedRef<LLMService | null>

  setActive(id: string | null): void

  register(init: LLMServiceInit): LLMService
  unregister(id: string): void
  clear(): void
  get(id: string): LLMService | undefined

  setLabel(id: string, label: string): void
  setStatus(id: string, status: LLMServiceStatus): void
  setProgress(id: string, percentage: number, phase?: string | null): void
  setContent(id: string, content: string, lastUpdate?: number | null): void
  setError(id: string, error: string | null): void
  setVersions(id: string, versions: LLMServiceVersion[]): void
  setActiveVersion(id: string, versionNumber: number | null): void
  setGenerations(id: string, generations: LLMServiceGeneration[]): void
  setCurrentGeneration(id: string, generationId: string | null): void
  setBusy(id: string, busy: boolean): void
  setDirty(id: string, dirty: boolean): void
}

// ── Live Plugin API ─────────────────────────────────────────────────────

export interface LivePartialEventData {
  /** Segment this partial belongs to — used to match the opposite-language
   *  translation partial in cross mode. */
  turnId?: string
  text?: string
  language: string
}

export interface LiveFinalEventData {
  turnId: string
  speakerId: string | null
  /** false when speakerId is a generic provider tag ("Guest-1", "spk_0").
   *  Absent when unknown. @see Speaker.defined */
  speakerDefined?: boolean
  text?: string
  words: Array<{
    id: string
    text: string
    startTime?: number
    endTime?: number
    confidence?: number
  }>
  startTime: number
  endTime: number
  startDate?: number
  endDate?: number
  language: string
  translations?: Array<{
    translationId: string
    text: string
    language: string
  }>
}

export interface LiveTranslationEventData {
  turnId: string
  language: string
  /** Original language of the turn (the side being translated from). */
  sourceLanguage: string
  text: string
  final: boolean
  startTime: number
  endTime: number
  speakerId: string | null
  /** @see LiveFinalEventData.speakerDefined */
  speakerDefined?: boolean
}

export interface LivePluginApi {
  partial: ShallowRef<string | null>
  /** Whether the provisional text of the turn being spoken reaches the
   *  screen at all — it feeds both the transcription panel and the live
   *  subtitles, so turning it off silences the two of them. */
  partialsVisible: Ref<boolean>
  showPartials(): void
  hidePartials(): void
  /** True while partials keep arriving — the only sign anyone is talking,
   *  and the one the UI falls back on once the text itself is hidden. Stays
   *  on for silenceDelay after the last partial. */
  isSpeechActive: Ref<boolean>
  /** Milliseconds without a partial before speech counts as over. ASRs
   *  differ in how often they emit — one per word, or one every few
   *  seconds — so a host tunes this to its backend. */
  silenceDelay: Ref<number>
  hasLiveUpdate: Ref<boolean>
  ttsAvailable: boolean
  ttsEnabled: Ref<boolean>
  ttsReady: Ref<boolean>
  enableTTS(): void
  disableTTS(): void
  onPartial(event: LivePartialEventData, channelId: string): void
  onFinal(event: LiveFinalEventData, channelId: string): void
  prependFinal(event: LiveFinalEventData, channelId: string): void
  prependFinalBatch(events: LiveFinalEventData[], channelId: string): void
  onTranslation(event: LiveTranslationEventData): void
}

// ── Chat Plugin API ───────────────────────────────────────────────────────

export type ChatRole = "user" | "assistant"

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt?: number
  tokenCount?: number
  /** True only for the virtual in-flight assistant message during streaming. */
  streaming?: boolean
  /** Set on an assistant message that reports a failure instead of a reply:
   *  rendered as an error card, its content is ignored. */
  error?: ChatMessageError
}

/** A failure reported in the thread. The host writes the texts (already
 *  translated) and owns the action: clicking it emits "chat:errorAction". */
export interface ChatMessageError {
  title: string
  description?: string
  action?: { id: string; label: string; icon?: string }
}

export interface ChatSession {
  id: string
  title: string
}

export interface ChatPluginApi {
  // ── State (read by the UI) ──
  readonly drawerOpen: Ref<boolean>
  readonly sessions: Ref<ChatSession[]>
  readonly activeSessionId: Ref<string | null>
  readonly messages: Ref<ChatMessage[]>
  readonly isStreaming: Ref<boolean>
  readonly streamingContent: Ref<string>
  readonly isLoadingSession: Ref<boolean>
  /** messages plus the in-flight assistant message while streaming */
  readonly allMessages: ComputedRef<ChatMessage[]>

  // ── UI actions (no network) ──
  setDrawerOpen(open: boolean): void

  // ── State setters (host-pushed after network) ──
  setSessions(sessions: ChatSession[]): void
  setActiveSession(sessionId: string | null): void
  setMessages(messages: ChatMessage[]): void
  addMessage(message: ChatMessage): void
  updateSessionTitle(sessionId: string, title: string): void
  setLoadingSession(loading: boolean): void

  // ── Streaming lifecycle ──
  streamStart(): void
  streamAppend(token: string): void
  /** Finalize the streamed text as a permanent assistant message and reset. */
  streamEnd(content: string, meta?: { tokenCount?: number }): void
  /** Abort streaming (error/cancel) without committing a message. */
  streamAbort(): void
}

// ── Core ────────────────────────────────────────────────────────────────

export interface Core {
  // ── State ────────────────────────────────────────────────────────────
  readonly title: Ref<string>
  readonly date: Ref<string | number | null>
  readonly activeChannelId: Ref<string>
  readonly capabilities: Ref<CoreCapabilities>
  /** Formats shown in the verbatim panel's download menu (see
   *  CoreOptions.verbatimFormats for the initial value). A Ref, not a plain
   *  array: there's no dedicated setter and no web component prop (a web
   *  component attribute can't carry an array) — set verbatimFormats.value
   *  directly once you hold `core`, the same way you set capabilities. */
  readonly verbatimFormats: Ref<DownloadFormat[]>
  /** True when verbatimFormats is still the built-in default — the verbatim
   *  panel then fulfills "txt" itself instead of emitting "verbatim:export". */
  readonly verbatimFormatsAreDefault: ComputedRef<boolean>

  // ── Stores ───────────────────────────────────────────────────────────
  readonly speakers: SpeakersStore
  readonly channels: Map<string, ChannelStore>
  readonly activeChannel: ComputedRef<ChannelStore | undefined>
  /** Speakers of the active translation's turns, the ones a listing shows:
   *  `speakers` spans every loaded track. */
  readonly activeSpeakers: ComputedRef<Speaker[]>

  /** Reading size of the transcript text, in pixels. Chrome (buttons,
   *  headers, the sidebar) keeps its own scale. Writable: there is nothing to
   *  guard, and a change is announced by "transcript:fontSize". */
  readonly transcriptFontSize: Ref<number>
  /** Colour theme of the editor. Writable: a host can restore a stored
   *  preference, and a change is announced by "theme:change". */
  readonly theme: Ref<EditorTheme>
  /** Brand colour, pushed by the host so the editor's accents match the app
   *  around it. Null keeps the editor's own. Applied as an inline style on
   *  the editor's root, which is the only thing that outranks the token
   *  declarations inside the shadow tree. */
  readonly primaryColor: Ref<string | null>

  // ── Layout chrome ────────────────────────────────────────────────────
  /** True while the viewport is at phone width — below the breakpoint where
   *  Layout swaps the permanent sidebar for the drawer. Read it instead of
   *  duplicating the media query: a host rendering its own header needs the
   *  exact same threshold to know when its sidebar button is worth showing. */
  readonly isMobile: Readonly<Ref<boolean>>
  /** Whether the sidebar drawer is open. Only the mobile, single-panel
   *  layout mounts that drawer — on desktop the sidebar is permanent and in
   *  split view there is none. */
  readonly sidebarOpen: Readonly<Ref<boolean>>
  /** Opens or closes that drawer. Opening is refused, silently and without
   *  an event, while the viewport is wider than the breakpoint: there is no
   *  drawer to open, and a stored "open" would spring it on the next resize.
   *  Closing always applies. */
  setSidebarOpen(open: boolean): void

  // ── Navigation ───────────────────────────────────────────────────────
  setDocument(doc: EditorDocument): void
  setActiveChannel(channelId: string): void
  setChannel(channelId: string, channel: Channel): void

  // ── Scoped events ────────────────────────────────────────────────────
  onActiveTranslation<K extends TurnEventKey>(
    event: K,
    handler: (payload: CoreEventMap[K]) => void,
  ): () => void

  // ── Plugin slots ─────────────────────────────────────────────────────
  audio?: AudioPluginApi
  transcriptionEditor?: TranscriptionEditorPluginApi
  live?: LivePluginApi
  subtitle?: SubtitlePluginApi
  notice?: NoticePluginApi
  search?: SearchPluginApi
  llmServices?: LLMServicesPluginApi
  chat?: ChatPluginApi

  // ── Plugin UI ────────────────────────────────────────────────────────
  /** Components registered by installed plugins, keyed by UI slot. */
  readonly components: Partial<Record<UISlot, Component>>

  // ── Events ───────────────────────────────────────────────────────────
  on<K extends keyof CoreEventMap>(
    event: K,
    handler: (payload: CoreEventMap[K]) => void,
  ): () => void
  off<K extends keyof CoreEventMap>(
    event: K,
    handler: (payload: CoreEventMap[K]) => void,
  ): void
  emit<K extends keyof CoreEventMap>(event: K, payload: CoreEventMap[K]): void

  // ── Plugins ──────────────────────────────────────────────────────────
  use(plugin: CorePlugin): void
  destroy(): void
}
