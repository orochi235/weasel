---
packages: [editor, storage, prefs]
---

# 9.1 Documents in storage

A document in an editor lives in storage as two entries: the scene's **snapshot**, stamped with when it was saved,
and its **undo stack**, paired with that snapshot so it restores only onto the state it was saved beside. Both are
written through a **record cache** over a storage adapter, `localStorage` unless the app opens another. Preferences
live beside them under a prefix of their own, never inside the document.

| Names | Import from | React |
|---|---|---|
| `useSessionPersistence`, `SessionPersistenceOptions`, `useAutosave`, `AutosaveOptions`, `SessionWrite` | `@weasel-js/editor` | Yes |
| `savedAtOf`, `readStored`, `writeSession`, `isUnreadableKey`, `SessionEntry`, `openSessionRecords`, `OpenSessionOptions` | `@weasel-js/editor` | No |
| `nodeSpecsFromSnapshot`, `docFromSnapshot`, `adoptSnapshotPages`, `snapshotRebuildsTree`, `SnapshotLoadOptions` | `@weasel-js/editor` | No |
| `sessionSaveReporter`, `SessionSaveNotice` | `@weasel-js/editor` | No, but raises a toast from `@weasel-js/ui` |
| `openPrefs`, `openPrefsSync`, `PrefsOptions` | `@weasel-js/prefs` | No |

`@weasel-js/editor` has one entry point, and React, `@weasel-js/core`, `@weasel-js/ui`, and `@weasel-js/prefs` are
required peers of it, so a name marked "No" still comes from a package that needs them installed. `@weasel-js/prefs`
needs React only under `@weasel-js/prefs/react`.

What a snapshot holds, the snapshot codec, and the document envelope are [§3.19](../03-the-scene/19-saving-and-loading.md).
Storage adapters and record caches are [§2.6](../02-foundations/06-storage.md). History is
[§2.4](../02-foundations/04-history.md), and how a scene's history saves and restores is
[§3.13](../03-the-scene/13-history-on-a-scene.md). The editor frame around these hooks, with its file commands, is
[§13.1](../13-app-frames/01-the-editor-frame.md); preference stores in full are
[§12.2](../12-settings/02-stores.md); writing a scene out as a file is [§9.2](02-export.md).

## What is written where

| Entry | Key | Value | Written by | Read by |
|---|---|---|---|---|
| Scene | `sceneKey` | `encodeSceneDocument(scene).scene`, an encoded snapshot, with `savedAt` added: milliseconds since the epoch | `useSessionPersistence`, on each save | The app, before the scene is made: `readStored`, then core's `decodeSnapshot`, then `nodeSpecsFromSnapshot` and `docFromSnapshot` |
| Undo stack | `historyKey` | `encodeSceneDocument(scene).history`, a `PairedHistory` | `useSessionPersistence`, on each save, after the scene | `useSessionPersistence`, once per scene and history slot, through `restorePairedHistory` |
| An unreadable entry | `<key>:unreadable`, then `:2`, `:3`, and on | The entry as it was stored | `readStored`, when its reader throws | Nothing: kept for a person to recover |
| A set-aside scene | `<primaryKey>:set-aside`, then `:2`, `:3`, and on | A scene from the fallback store that lost to the one in storage | `openSessionRecords` | Nothing |
| Preferences | Under the store's own `prefix` | One record per stored value, each stamped with the version it is at | The prefs store | `openPrefs`, `openPrefsSync` |

- **The two halves are stored apart.** The envelope's `format` and `version` are not stored: the scene and its
  stack go under separate keys so that a shape migration of one never disturbs the other.
- **`savedAtOf(value)`** reads the stamp, and answers `undefined` for an entry saved without one, as every entry
  was before 2026-11-14. It is how two copies of one session in different storage are told apart.
- **Without `records`,** each key is kept in `localStorage` under the key itself, through a record cache of its own
  opened with `retryMs: false`.

## Saving: `useSessionPersistence` { .react }

```ts
function useSessionPersistence<D, L extends string, P>(scene: Scene<D, L, P>, opts: SessionPersistenceOptions): AutosaveHandle
```

Restores the undo stack once per scene and history slot when the scene has no undo or redo entries, then saves the
scene and its stack, as `useAutosave` does, whenever the scene's content or its history changes, and once on mount. A
render alone saves nothing. It returns `useAutosave`'s handle. It does not read the scene: the app reads the
`sceneKey` entry and builds the scene from it before calling the hook. `scene` may be an `EditingSession`
([§3.17](../03-the-scene/17-editing-sessions.md)): restored entries' recorded selection changes replay into the one
passed.

| Option | Default | Meaning |
|---|---|---|
| `sceneKey` | | The key the scene is saved under. |
| `historyKey` | | The key the undo stack is saved under. |
| `records` | `localStorage`, under the keys themselves | A `RecordCache` holding both entries, the keys its record names. Open it before the scene is made, so its reads are ready. |
| `loadHistory` | The `historyKey` entry | Reads the saved stack, as `pairHistory` wrote it. Return `null` for none. |
| `debounceMs` | `300` | How long after a change the save runs. |
| `onSaved(ok, error?)` | Errors logged with `console.error` | Called after every save attempt with whether the scene was written, and the error when encoding or the save threw. |
| `historyRecovery` | `'strict'` | `restoreHistory`'s `recovery`: `'strict'` drops a stack naming an op this build cannot rebuild, whole; `'best-effort'` keeps it, the op a placeholder that changes nothing. |
| `onHistoryRestore(outcome)` | | Hears how the restore went: a `HistoryRestore`, or `{ status: 'failed', error }`. |

The rules:

- **No save runs until the restore has.** Otherwise the first save would write the empty initial stack over the
  saved one.
- **A stack not restored is deleted.** Any `restorePairedHistory` status but `'restored'` (`'unpaired'`,
  `'mismatched'`, `'stale'`), or a throw from it, deletes the `historyKey` record, so a stack saved beside a scene
  that loaded otherwise (rebuilt, migrated, unreadable, or replaced) is dropped. A throw is reported as
  `'failed'`, and the stack starts empty rather than wedging every boot.
- **A throw from `loadHistory`** starts the stack empty, reported through `onHistoryRestore`, or `console.error`
  without it. The record is not deleted in this case.
- **History replays through the scene's default adapter.** On mount the hook sets the scene's history adapter to
  `defaultCommitAdapter(scene)`, and clears it on unmount, so a restored entry whose ops wrote no scene state (a
  selection change) still replays after a reload.

## The order of a save

Every save goes through `writeSession`'s order, the scene as the **document** and the stack as its **dependent**:

| Step | What happens | If it fails |
|---|---|---|
| 1 | Each entry `readStored` could not read and that this save would write over is copied aside first. | Nothing is written. The save answers false. |
| 2 | The dependents are removed, and the removal flushed. | Whatever was removed is put back. The save answers false, leaving the old document and stack. |
| 3 | The document is written and flushed. | The previous document and dependents are put back. The save answers false. |
| 4 | The dependents are written and flushed. | They are removed again. The save still answers true: the document landed. |

Storage that writes each record on its own, as IndexedDB does, therefore never holds a stack beside a document it
was not saved with, even when the page goes away partway: an older stack would replay against the wrong document.
Saves to one document run one at a time, in the order they were called.

`writeSession(primary, dependents?, records?)` is that write on its own, each argument a `SessionEntry`, a
`readonly [key, value]` whose value JSON reads back as itself. It resolves whether the document was saved. A document
value of `undefined` removes the document and its dependents and writes none of them; a dependent's `undefined`
removes that dependent.

## `useAutosave` { .react }

```ts
function useAutosave(write: () => SessionWrite | null, opts?: AutosaveOptions): AutosaveHandle
interface SessionWrite { primary: SessionEntry; dependents?: readonly SessionEntry[] }
interface AutosaveHandle { hold(): () => void }
```

Runs `write` a delay after each change and writes what it returns through `writeSession`'s order. It also saves at
once on unmount, and when the page goes away or turns hidden (`onLeave`, [§2.6](../02-foundations/06-storage.md#a-record-cache)).
`useSessionPersistence` is this hook with a `write` that encodes the scene.

| Option | Default | Meaning |
|---|---|---|
| `debounceMs` | `300` | The delay. An infinite delay saves only on unmount, or when the page goes away or turns hidden. |
| `revision` | Every render schedules a save | Given, a save is scheduled on mount and then only when it changes. |
| `target` | None | An array naming the document and store. When an element changes, the old target's pending save is written before the new one is scheduled. |
| `onSaved(ok, error?)` | Errors logged with `console.error` | Hears each save that lands or fails: whether the primary entry was written, and the error when `write` threw or the save did. |
| `records` | `localStorage`, under the keys themselves | Where the entries are kept, the keys the records' names. |

- **`hold()`** writes a pending save, then keeps anything from being written until the release it returns is called.
  The last release schedules a save. Hold before replacing a document's contents in place.
- **`write` returning null** skips that save; `useSessionPersistence` returns null until its restore has run.
- **A save already written on leave** is not written again when its timer runs.
- **Capture order is per document.** During ordinary autosave, only the newest capture waits behind a write in
  progress. A capture it replaces produces no `onSaved` call. Saving on page leave can send the latest primary
  write immediately when it has no dependents or its history is fingerprint-paired.
- **An `onSaved` that throws** is logged, and the saves queued behind it still run.

`sessionSaveReporter(notice)` makes an `onSaved`: the first failure in a run raises `notice` (`{ id, title,
description }`) as a danger toast that stays up, and the next save that lands takes it down.

## Unreadable entries

```ts
function readStored<T>(key: string, read: (value: unknown) => T, fallback: () => T, records?: RecordCache): T
```

The entry under `key` passed through `read`, or `fallback()` when there is none, when its records could not be read,
or when `read` throws. `read` gets a structured clone, free to change.

When `read` throws, the entry is copied to `<key>:unreadable` (or the first free `:2`, `:3`, and on, unless an
earlier copy already holds the same value), with a `console.error`. Until that copy has landed, `writeSession` and
`useAutosave` refuse to write over or remove `key`: they answer false and try the copy again on each save. A failed
read, like a failed write, does not cost the stored document. Where the cache holding it is not writable, nothing is
copied and the error says so.

`isUnreadableKey(key)` says whether a key is such a copy (`:unreadable` or `:unreadable:<n>` at its end), for a
lister of entries to skip.

## Opening a session in other storage

```ts
function openSessionRecords(options: OpenSessionOptions): Promise<RecordCache | undefined>
```

Opens a record cache over `storage` (IndexedDB, say) for `useSessionPersistence`'s `records`, and resolves once its
records can be read. A session found in `fallback` that is newer is moved across, and removed from `fallback` once all
of it has landed, or once it has lost.

| Option | Default | Meaning |
|---|---|---|
| `storage` | | Where the session is kept, such as `createIndexedDbAdapter({ database })`. |
| `prefix` | `''` | The record cache's prefix in `storage`. |
| `primaryKey` | | The scene's key. Its `savedAt` stamp says which copy is newer. |
| `dependentKeys` | `[]` | The keys saved beside the scene, such as its undo stack. |
| `fallback` | `localStorageAdapter` | Where the session was kept before, or is kept where `storage` will not open, each entry under its key. |
| `setAsideKey` | `` `${primaryKey}:set-aside` `` | Where a losing `fallback` scene is kept when it has no stamp and differs. The next takes `:2`, `:3`, and on. |

- **The stamps decide.** The later stamp wins, a stamped copy beats an unstamped one, and the copy in `storage` wins
  a tie or when neither is stamped.
- **Resolves `undefined`**, leaving the session in `fallback`, where `storage` will not open or cannot be written,
  and where the newer session could not be read or moved whole. An app given `undefined` passes no `records`, and the
  session stays in `localStorage`.
- **The move is whole.** Dependents in `storage` that `fallback` does not have are removed in the same write, so an
  old stack never loads beside the moved scene. Dependents in `fallback` with no scene beside them are deleted, not
  moved. When the scene lands and a dependent does not, `fallback` keeps the whole session, and the next open finishes
  the move: the same scene in both places, with a dependent missing from `storage`, is an unfinished one.
- **`fallback` is cleared only of what was read.** After a key that could not be read, nothing is moved or removed.
  Before removing anything, every key is read again, and all of them stay if one has changed. A write another tab
  lands between that read and the delete can still be lost, since `StorageAdapter` has no conditional delete.
- **`fallback` may be `storage` itself**, with no `prefix`: there is nothing to move, and nothing is removed.

## Reviving a snapshot

These read a decoded snapshot, as `decodeSnapshot` or `parseSnapshot` returns one; none reads JSON. They build what
`useScene` takes.

| Function | Returns |
|---|---|
| `nodeSpecsFromSnapshot(json, registry = {}, migrate = (d) => d, opts = {})` | `AddNodeSpec[]` for `useScene`'s `initial`: `specsFromSerialized` over `adoptSnapshotPages(json)`, with `unknownKeys: 'skip'` unless `opts` says otherwise, then `migrate` over a copy of each node's `data`. |
| `docFromSnapshot(json)` | The document values for `useScene`'s `doc`, each a copy, without `core:pages`; `undefined` for a snapshot with none. |
| `adoptSnapshotPages(json, registry = {}, opts = {})` | `json` with its pages made page nodes, when `snapshotRebuildsTree`; otherwise `json` as it is. |
| `snapshotRebuildsTree(json, { pages? })` | Whether loading rebuilds the tree: no node of the snapshot has a `pageRun` field, and it has a `core:pages` value or `opts.pages` gives pages. |

`SnapshotLoadOptions` is `specsFromSerialized`'s options plus `descriptor` (measures each root as it is placed on its
page), `pages` (the pages a snapshot saved before its app had any gets), and `systemLayers` (given, the specs are
built into a scene of those layers, so a snapshot the scene cannot hold throws inside the reader's `readStored`,
where its fallback catches it).

- **`migrate` is the app's own migration**, run after the engine's migrations of the snapshot's version and
  encoding. It gets a copy, so `json` is left as it is.
- **A rebuilt tree drops its stack.** A stack saved beside a snapshot whose tree the load rebuilds was recorded
  against the old tree; its fingerprint no longer matches, and `useSessionPersistence` deletes it. Pages are
  [§3.10](../03-the-scene/10-pages.md).
- **Pages need the scene's composition.** `adoptSnapshotPages` builds a scene on the rigid composition unless
  `opts.composition` says otherwise, and throws when the `core:pages` value is malformed.

## Preferences beside a document

```ts
function openPrefs<S extends PrefGroup>(schema: S, options: PrefsOptions): Promise<PrefsStore<S>>
function openPrefsSync<S extends PrefGroup>(schema: S, options: PrefsOptions & { storage: SyncStorageAdapter }): PrefsStore<S>
```

A prefs store opens a record cache over `options.storage` under `options.prefix` (`'myapp.prefs.'`), runs
`migrations` over the stored records, and flushes when one ran. `openPrefsSync` takes a `SyncStorageAdapter`, so the
store is ready before anything renders. A schema it refuses throws before storage is opened.

Prefs and a document may share one adapter under different prefixes; they never share records, and no preference is
in a snapshot or a stack. `EditorShell`'s `prefs` takes either an open store or `{ schema, ...options }` for
`openPrefsSync` (`EditorPrefs`); a store opened from options is shared by every shell naming the same `storage`,
`prefix`, and `schema`. The store itself, its migrations, and its validators are
[§12.2](../12-settings/02-stores.md).

## Read from

`packages/editor/src/useSessionPersistence.ts`, `useAutosave.ts`, `sessionStore.ts`, `openSessionRecords.ts`,
`snapshot.ts`, `sessionSaveNotice.ts`, the exported types of `editorPrefs.tsx`, `index.ts`, and `package.json`;
`packages/storage/src/index.ts`; `packages/prefs/prefs/src/open.ts`, `index.ts`, and `package.json`;
`packages/core/src/core/persistence/sceneDocument.ts`; `packages/history/src/restore.ts` (`HistoryRecovery`); and, for
how an app wires them, `apps/draw/src/openSession.ts`, `useSessionPersistence.ts`, `sceneLoading.ts`, and
`prefs.ts` (2026-12-13).
