---
packages: [core, history]
---

# 3.13 History on a scene

A scene owns one undo history, and every recorded edit of its document lands there. The history is the engine
from `@weasel-js/history` ([§2.4](../02-foundations/04-history.md)), built by the scene and reached through
`scene.history` and the scene's own `undo`, `redo`, and entry methods. This page covers what the scene adds
to the engine: how steps re-enter the scene, what an entry holds, where a mode's journal fits, and how a
history is saved beside its document.

Everything here is exported from the root of `@weasel-js/core`; `createHistory`, the op registry functions,
`SCENE_HISTORY_FORM`, and `RestoredOpError` are also on `@weasel-js/core/engine`. None of it needs React.

What gets recorded, and how (`batch`, `applyBatch`, `untracked`, registered ops), is
[§3.12](12-changing-a-scene.md). Selection is [§3.16](16-selection.md), and
which session a step restores it into is [§3.17](17-editing-sessions.md). The scene's snapshot, which a saved
history is paired with, is [§3.19](19-saving-and-loading.md). The guide teaches history in
[Chapter 7](../../07-history-and-undo.md).

## One history per document

The scene builds its engine with no adapter: the ops it records close over their payloads. Two scene options
configure it, with the engine's defaults.

| Option (`createScene`, `useScene`) | Default | Meaning |
|---|---|---|
| `historyLimit` | Unbounded | The most entries the undo stack holds. |
| `coalesceWindowMs` | `0` | The window in which consecutive same-shaped edits merge into one entry: repeated writes of one kind to one node or layer (`setPose`, `update`, and the other kit ops, each keyed by its kind and the id it addresses), or repeated `applyBatch` calls whose ops carry matching `coalesceKey`s. `0` records every edit as its own entry. A `scene.batch` entry merges only through its own `coalesceKey` option ([§3.12](12-changing-a-scene.md#batches)). |

| Scene member | Returns | Meaning |
|---|---|---|
| `undo()` | `boolean` | Step back one entry. `false` when there is none. |
| `redo()` | `boolean` | Step forward one entry. `false` when there is none. |
| `canUndo()`, `canRedo()` | `boolean` | Whether the step has an entry to take. |
| `history` | `History` | The engine, in the shape `@weasel-js/history` defines. |

- **`scene.history` is a front for the engine, not the engine.** Each member that changes state routes
  through the scene: an undo driven through it bumps `scene.getVersion()` and notifies the scene's subscribers
  as `scene.undo()` does. Reads forward to the engine.
- **`history.getVersion()` and `history.subscribe` are the engine's.** They count history operations, where
  the scene's count every mutation.
- **`history.apply` and `history.applyOps` record an edit** as `applyBatch` does, and throw inside
  `scene.untracked`.
- **`history.goto(n)` is strict where `jumpToHistoryIndex` is lenient.** It throws a `RangeError` for a depth
  that is not a whole number from 0 to the total, and an `Error` while a journal is open.
- **An undo or redo never needs `unlocked`.** A step reaches a locked node.
- **`loadState` clears the history,** as `loadScene` starts with none.

## Entries

| Scene member | Returns | Meaning |
|---|---|---|
| `historyEntries()` | `readonly { id: string; label: string }[]` | Every entry reachable from the present state: applied entries oldest first, then redoable entries in the order a redo would apply them. An entry's `id` is stable. |
| `historyIndex()` | `number` | The count of applied entries. `0` is the initial state. |
| `jumpToHistoryIndex(index)` | `boolean` | Step to `index`, clamped to `[0, total]`. `true` when anything moved. |

- `jumpToHistoryIndex` answers `false` and moves nothing for `NaN`, for a finite number that is not whole, and
  while a journal is open over the stack. `Infinity` clamps to the newest entry.

## What an entry restores

- **The document.** An entry holds the scene's own ops for the writes an edit made, whichever way the edit
  was made, and beside them the `external()` part an op named. An undo restores those writes; for an `applyBatch` entry it does not call the ops' `invert()` or
  the adapter again.
- **An op that wrote no scene state** (a selection change handed to `applyBatch`, an app's op over its own
  store) is held as itself beside the scene's writes, bound to the adapter `applyBatch` was given, and a
  step replays it against that adapter.
- **The selection.** Each entry records the selection around its edit, and undo, redo, and a jump put it
  back. Changing the selection is never an entry of its own. With several editing sessions, the selection
  recorded and restored is the stepping session's ([§3.17](17-editing-sessions.md#history-across-sessions)).
- **Never an untracked write.** Undo and redo move between recorded states. The next recorded edit starts
  from whatever `untracked` writes left, so undoing it lands there.

`sceneHistorySelection(scene)` answers the scene's selection as the `{ get, set }` that `createHistory`'s
`selection` option takes, for a second history over the same scene that should restore selection as the
scene's own does.

## Journals over a scene

A [journal](../02-foundations/04-history.md#journals) is a sub-history that commits to its parent as one
entry or cancels as none. `scene.history` is the handle a mode machine
([§5.19](../05-input/19-modes-and-capabilities.md)) opens its journals against.

| Where | Meaning |
|---|---|
| `scene.history.beginJournal(opts)` | Opens a journal inside the one edits go to now, else on the engine, so an edit session begun during a mode lands in the mode's journal as one entry. |
| `scene.history.resumeJournal(journal)` | Resumes a suspended journal. |
| `scene.history.activeJournal()` | The journal edits go to now, or `null`. |
| `scene.history.openJournals()` | Every journal not yet closed, suspended ones included. `loadState` throws while there is one. |
| `getActiveJournal` (scene option) | `() => Journal | null`, consulted by every recorded edit. |
| `scene.setActiveJournalAccessor(fn)` | Installs the accessor after construction, or clears it with `null`. Overrides the option. For a journal source that needs `scene.history` to be built. |

While the accessor answers a journal:

- Every recorded edit is recorded there instead of as a new entry on the scene's stack: `applyBatch`, a
  direct mutator such as `setPose`, a `batch`, and `history.apply`, `applyOps`, `recordEntry`, and `seal`.
  The scene's state changes as usual; only where the entry goes differs.
- `scene.undo()`, `redo()`, `canUndo()`, and `canRedo()` step and read the journal, so they take back the
  edits that went to it.
- `jumpToHistoryIndex` and `history.goto` refuse, because the journal's edits sit over the stack's top.
- `loadState` throws, as it does while a journal opened through `scene.history` is suspended. Commit or cancel the journal first.

A journal opened through `scene.history` applies, undoes, and cancels through the scene as the history's own
steps do, and each of its changes notifies the scene's subscribers, opening, suspending, and resuming
included. Closing a journal closes every journal opened inside it.

## Saving history

A history is recorded against one tree, so it is saved beside the scene snapshot it belongs to and restored
only onto that state.

### The scene's own members

| Member | Meaning |
|---|---|
| `serializeHistory()` | The engine's `SerializedHistory` marked with `form: SCENE_HISTORY_FORM`, as a `SerializedSceneHistory`. |
| `restoreHistory(snapshot, options?)` | Replaces the stacks from a snapshot and returns a `HistoryRestoreReport`. No op applies and node state is not touched. |
| `setHistoryAdapter(fn)` | Installs, or clears with `null`, the accessor for the adapter that restored external ops apply against. Read at each apply. |
| `opRegistry` | Where restored external ops find their factories. |

- **Call `restoreHistory` on a scene already in the snapshot's head state,** which is right after `loadState`
  from the paired scene snapshot.
- **Never call either mid-`batch`.** The open batch's ops are not yet recorded, and a restore replaces the
  stacks underneath it.
- **The recorded form.** `SCENE_HISTORY_FORM` is `4`. A snapshot carrying another form is not restored: a
  strict restore throws `HistoryRestoreError`, and a best-effort one drops it and reports `restored: false`.
- **What rebuilds an op.** A kind registered with `registerOp` rebuilds as the scene's own op. Any other is
  an external op, one handed to `applyBatch`, and rebuilds through `opRegistry`, bound to the
  `setHistoryAdapter` accessor, which has to be set before the restore.
- **Strict by default.** An op nothing rebuilds, or an external op with no history adapter set, throws
  `HistoryRestoreError`, whose `report` lists them, and leaves the history as it was. With
  `recovery: 'best-effort'` each becomes a placeholder that changes nothing
  ([§2.4](../02-foundations/04-history.md#persisting)).
- **A restored external op that fails on a step** throws `RestoredOpError` and leaves its entry and the state
  where they were. Its `reason` is `'no-adapter'` when the accessor was cleared and `'threw'` when the op's
  apply threw; `op` is the op's name and `entry` its `{ id, label }`.
- **What a snapshot drops.** An op handed to `applyBatch` that wrote no scene state is saved as itself, so an
  entry holding one with no `name` is dropped. Payloads are carried as they are: typed arrays inside poses
  are the caller's concern, and the document envelope below encodes them.
- **Restored entries never coalesce with new ones.** A restore notifies subscribers once.
- **Ids.** A node id that a restored entry adds or removes is passed over when the scene mints an id, since
  an undo or redo can bring that node back.

### Op factories

A restored external op is rebuilt from its `name` and `args` by a factory, `(args: unknown) => Op`, looked up
in an `OpRegistry`. Scene history reserves the `adapter:` prefix to route these names to the adapter registry,
including when a scene handler uses the same name. The registration rules are `ExtensionRegistry`'s
([§2.3](../02-foundations/03-registries.md)).

| Export | Meaning |
|---|---|
| `createOpRegistry({ parent? })` | A registry of op factories. `parent` answers every name the registry does not hold: by default the kit's built-in factories (`insert`, `delete`, `transform`, and the rest), and `null` for nothing but the registry's own. |
| `registry.rebuild(name, args)` | The op, or `null` when no factory here or in a parent has the name. |
| `defaultOpRegistry` | The registry a scene or history uses when its host names none. Every such host on the page shares it. |
| `registerOpFactory(name, build, options?)` | Registers on `defaultOpRegistry` and returns the release. A different builder under a taken name throws unless `replace` is passed. |
| `opRegistry` (scene option) | The scene's registry. A host that should not see another host's factories passes its own. |
| `createHistory(adapter, options?)` | Core's wrapper over the engine's `createHistory`: `restore()` asks a supplied `rebuildOp` first and falls through to `options.opRegistry`, else `defaultOpRegistry`; diagnostics go to the kit's `history` debug namespace. |

A factory has to return an op equivalent to one freshly made at the original call site.

### The document envelope

The envelope is a scene and its history as one JSON value, with typed arrays encoded.

```ts
interface SceneDocumentEnvelope<TData, TLayer extends string, TPose> {
  format: 'weasel/scene-document';   // SCENE_DOCUMENT_FORMAT
  version: 1;                        // SCENE_DOCUMENT_VERSION
  scene: Encoded<SerializedScene<TData, TLayer, TPose>>;
  history?: PairedHistory;           // { scene: string; history: Encoded<SerializedSceneHistory> }
}
```

`PairedHistory.scene` is a fingerprint of the scene the history was saved beside. The envelope's version is
its own, apart from the scene snapshot's version and the history's form.

| Function | Meaning |
|---|---|
| `encodeSceneDocument(scene, { history? })` | The envelope, with the history paired unless `history` is `false`. |
| `decodeSceneDocument(value)` | A `SceneDocument`: the scene ready to load, and the history still encoded. Throws `SnapshotShapeError` on a value that is not an envelope of this version or whose scene is malformed. A `history` that is not a paired one is left out. |
| `pairHistory(scene)` | The scene's history, encoded and paired with its current state, for a host that stores the two apart. |
| `restorePairedHistory(scene, paired, options?)` | Restores the history only when the scene's state has the fingerprint it was saved with. |
| `sceneFingerprint(snapshot)` | A fingerprint of the encoded scene content. Object member order is ignored and array order is preserved. |

`restorePairedHistory` answers a `HistoryRestore`:

| `status` | Meaning |
|---|---|
| `'restored'` | Restored; `report` is the scene's `HistoryRestoreReport`. |
| `'unpaired'` | `paired` is not a paired history: none was saved, or it predates pairing. |
| `'mismatched'` | The scene's state differs from the one the history was saved beside. |
| `'stale'` | The history was recorded in a form this build does not replay. |

- **Order.** Load the snapshot, run any migration of the app's own data, then restore. A migration that
  changed the content leaves a mismatched history, whose ops would have written the old content back.
- Any status but `'restored'` leaves the history as it was. `options` are `restoreHistory`'s, so a paired
  history naming an op the scene cannot rebuild throws under the strict default.
- `encodeSceneDocument` and `pairHistory` are not to be called mid-`batch`.

## Replaying another scene's edits

```ts
scene.replay(ops: readonly SerializedOp[]): void;
```

`replay` applies ops another scene recorded, given as their `name` and `args`: the `applied` ops of each
entry that scene's `history.observe` reports, an undo's `revert:` inverses included. It is what a sync layer
between two scenes calls.

- **Nothing is recorded.** The history is left as it was, apart from a `seal` so no later edit coalesces
  across the change, and `history.observe` reports nothing. Every step `observe` reports is therefore an edit
  made on this scene, and a sync layer can forward all of them without echoing back what it received.
- **Ops rebuild as `restoreHistory` rebuilds a snapshot's,** so a kind taught with `registerOp` has to be
  registered on the receiving scene too.
- **All or nothing.** When an op throws, as one addressing a node this scene does not hold does, the ops
  before it are taken back and the throw propagates: the two scenes have diverged.
- It throws on an unknown name before applying anything, and inside any other edit.
- Subscribers are notified once, as for any edit.

## Edits the history did not hear of

An `untracked` edit, or another scene's `replay`, can leave an entry naming a node or a layer that is no longer as the
entry left it. A step skips such an op and goes on: refusing it would put every entry beneath out of reach.

- **What is skipped.** An edit of a node or layer that is gone; an add whose id is taken, or whose layer or parent is gone;
  a removal, or the undo of an add, that would strand a child or a dependent; a move under a node that cannot hold it.
- **An id is not enough.** The undo of an add and the redo of a removal take only the node the op is of. One an unrecorded
  edit put under the same id stays. The node itself is known however often undo and redo have brought it back, though each
  time makes a new [incarnation](02-nodes.md#ids).
- **A skipped step is skipped back.** The redo of a skipped undo does nothing, and the undo of a skipped redo, so walking
  there and back leaves the unrecorded edit as it was.
- **Both survive a save.** `serializeHistory` writes a `state` beside an op that was skipped, or whose node's id another
  node holds, and beside no other.
- **A history saved before ops had a `state`** loads as one in which nothing was skipped, each op taking the node now
  under its id as its own. Nodes replaced after the load are told apart as usual.

## Read from

`packages/core/src/core/scene/undo/historyFacade.ts`, `historyForm.ts`, `historyIds.ts`, `sceneJournals.ts`,
`sceneSelection.ts`, `sceneRecording.ts`, `staleReplay.ts`, `opMemory.ts`, `nodeLineage.ts`, `boundOps.ts`, `useSceneOptions.ts`, and `types.ts` in the same
directory; `packages/core/src/core/ops/registry.ts` and `createHistory.ts`;
`packages/core/src/core/persistence/sceneDocument.ts`; and `packages/core/src/barrel/scene.ts` and
`persistence.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: the snapshot codec
(`encodeSnapshot`, `stringifySnapshot`, and the rest), which belongs to §3.19.
