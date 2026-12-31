---
packages: [history]
---

# 2.4 History

`@weasel-js/history` is the undo engine: ops with inverses, a history that applies and records them,
coalescing of rapid edits into one step, journals for a scoped run of edits, branches, and a serialized
form. It has no React and no DOM, and it knows nothing of a scene: the thing it mutates is an opaque
`adapter` that each op narrows for itself.

A scene's own history is this engine with the scene as its adapter, and adds the scene's ops, selection,
and op registry: [§3.13](../03-the-scene/13-history-on-a-scene.md). The ops that change a scene are
[§3.12](../03-the-scene/12-changing-a-scene.md). The guide teaches this in
[Chapter 7](../../07-history-and-undo.md).

## An op

An `Op` is an invertible mutation.

| Member | What it is |
|---|---|
| `apply(adapter)` | Applies the mutation. Returning `false` or `'noop'` says nothing changed; returning nothing means "mutated". |
| `invert()` | The op that undoes this one when applied to the same adapter. |
| `label` | A human-readable name. |
| `coalesceKey` | Lets a batch merge into the entry above it inside the coalesce window. See [Coalescing](#coalescing). |
| `name`, `args` | A stable factory name and serializable args that together rebuild the op from a saved history. An op with no `name` cannot be serialized. |
| `elideNoop` | Leaves the op out of the recorded entry when its first apply reports a no-op. For an op an owner appends to every edit in case it is needed. |
| `sessionOnly` | The op changes only what no document saves, such as a placed guide, and no other op depends on it. A snapshot leaves it out and keeps the entries around it. |
| `replayMemory` | What the op's owner remembers of it between replays, a `ReplayMemory`. The history carries it and never reads it. See [below](#replay-memory). |
| `caused()` | What the entry records in this op's place once it has applied: the ops that replay what it did. For an op whose effect is decided as it runs, so that undo and redo return to what it wrote. Read once, after the batch's first apply. |
| `external()` | For an op handed to a scene that writes both the scene and state elsewhere: the op for the part elsewhere, or `undefined` when it changed nothing there ([§3.12](../03-the-scene/12-changing-a-scene.md#applying-ops)). A history on its own does not read it. |

### Replay memory

An owner whose next replay of an op depends on how the last one went gives the op a `replayMemory`, which its inverse
and any wrapper of either share. A scene's ops use one to skip the redo of an undo they skipped.

| Member | Called |
|---|---|
| `save()` | By `serialize`. What it answers goes beside the op as `SerializedOp.state`, so it is as serializable as `args`; undefined leaves `state` out. |
| `load(saved)` | By `restore`, on each rebuilt op, with what `save` answered or undefined where the snapshot holds none. Only once the whole snapshot has rebuilt, so never for a refused one. |
| `pass(next)` | After a step over a coalesced entry, whose two halves hold different ops for one edit: `next` is the memory of the op the step back runs in this one's place, matched by `coalesceKey`. |

A best-effort placeholder saves the `state` it was read with.

Two rules bind every op:

- **An `apply` either completes or throws having changed nothing.** When one throws, the history takes back
  the ops before it in the step (inverting them, newest first), leaves the entry on the stack it was on, and
  rethrows. It cannot take back a partial write by the op that threw.
- **A batch in which every op reports a no-op pushes no undo entry.**

`createSwapOp({ name, label, before, after, emit, coalesceKey? })` builds the op for an edit that swaps one
whole value for another. `emit(value)` puts a value in force: it is called with `after` to apply and
`before` to undo. The op carries both values as its `args` (`SwapArgs`), so a serialized history can rebuild
the step.

## A history

```ts
const history = createHistory(adapter, options?);
```

The adapter is passed to each op's `apply`.

| Option | Default | Meaning |
|---|---|---|
| `coalesceWindowMs` | `0` | The window in which a new entry may merge into the previous one. A function is called at each push, so the window can follow a setting. About 500 ms suits rapid input. |
| `historyLimit` | Unbounded | The most entries the undo stack holds. A push past it evicts the oldest. `0` disables undo; a negative value is clamped to `0`, and `NaN` throws a `RangeError`. With `branching` it also caps what the kept branches hold together. |
| `onEvict` | | Called once per entry that permanently leaves the history. Not called by `clear()` or `restore()`. |
| `selection` | | `{ get, set }` over wherever the caller's selection lives. Supplied, each entry records the selection around it and undo, redo, and goto restore it. Omitted, the engine never touches selection. |
| `branching` | `false` | Keeps the redo future as a branch when a push is made while there is one. See [Branches](#branches). |
| `rebuildOp` | | How `restore()` turns a serialized op back into a live one. See [Persisting](#persisting). |
| `now` | `Date.now` | The clock, for tests. |
| `debug` | | A diagnostics sink. Omitted, the engine is silent. |

### Applying and stepping

| Method | What it does |
|---|---|
| `apply(op, label?)` | Applies one op and pushes an entry. |
| `applyOps(ops, label)` | Applies a batch and pushes it as one entry. |
| `recordEntry(ops, label, options?)` | Pushes an entry whose ops have already been applied, without calling `apply`. For recording changes made outside the history. `options.selectionBefore` is the selection from before the ops ran, which the engine cannot sample after the fact; `options.coalesceKey` folds the entry into the one on top. |
| `batch(label, write, options?)` | Runs `write` and lands everything it applied or recorded here in one entry. See [Batches](#batches). |
| `undo()`, `redo()` | One step back or forward. |
| `canUndo()`, `canRedo()` | Whether there is a step to take. |
| `undoDepth()`, `redoDepth()` | How many entries each stack holds. |
| `goto(n)` | Walks until exactly `n` entries are on the undo stack. Throws a `RangeError` for an `n` outside the entries. |
| `clear()` | Empties both stacks. |
| `seal()` | Ends the current coalescing run: the next entry is pushed fresh. For a caller that changed state the stack does not know about. |
| `dropRedo()` | Takes the redo stack away, as a push does, for a caller whose change landed somewhere this history does not record. |

Every one of the writing methods throws while a journal is active.

When a step throws, the ops it ran are inverted and the history stays where the call found it.

### Reading

| Method | What it answers |
|---|---|
| `entries()` | `{ undo, redo }` as `HistoryEntry[]`. `undo` runs oldest to newest, so its last element is what `undo()` pops next. The first element of `redo` is what `redo()` pops next. Built fresh on each call. |
| `timestampAt(i)` | The timestamp of entry `i`, counting through the undo stack and on into the redo stack. |
| `depthAt(t)` | The undo depth at which every entry stamped at or before `t` is applied. `goto(depthAt(t))` seeks the history to a time. |
| `prune(t)` | Evicts the oldest undo entries stamped before `t`: retention by age, beside `historyLimit`'s by count. Redo entries are never pruned. |
| `allForwardOps()` | The forward ops of every undo entry, in order. |
| `nextEntryId()` | The id the next pushed entry will take. |
| `getVersion()` | A counter bumped on every change to the stacks. |
| `subscribe(listener)` | Calls `listener` whenever the version bumps. Returns the unsubscribe. |
| `observe(listener)` | Hears what each change was, as a `HistoryStep`, after the stacks have changed and before `subscribe`'s listeners run. |

A `HistoryEntry` has a stable `id` (kept across coalesce merges), its `label`, a `timestamp`, `pushes` (1
plus one for every push coalesced into it), `touchedIds` (the node ids its ops' `args` name, as
`touchedIdsOf(ops)` reads them), and `selectionBefore` and `selectionAfter` when the history was given a
selection.

A `HistoryStep` has a `kind` and the entries it involved, each with its forward `ops` (what a redo
applies), its `baseOps` (what an undo inverts), and the ops this step `applied` for it. A push that took entries off
the redo stack lists them as `retired`, next redo first:

| `kind` | When |
|---|---|
| `'push'` | An entry was added. |
| `'coalesce'` | A push merged into the entry on top. |
| `'undo'`, `'redo'`, `'goto'` | The entries walked across, in the order walked. |
| `'branch'` | `switchBranch` made another future the redo stack. |
| `'prune'` | The undo entries `prune` evicted. |
| `'drop'` | The redo entries `dropRedo` took away, or the kept entries `dropBranch` evicted. |
| `'clear'`, `'restore'` | The stacks were replaced wholesale; no entries. |
| `'discard'` | A [session](#sessions)'s edits were taken back. The entries it took off the stacks, each with nothing `applied`; the step's own `applied` holds every op it ran. |

A step's own `applied` lists what it applied for no entry. A `'discard'` has it, and so does the `'goto'` of a
canceled journal that took back edits no entry held.

## Coalescing

Two mechanisms merge a new batch into the entry on top, so one undo takes back a burst of edits.

| | By an op's `coalesceKey` | By `recordEntry`'s `coalesceKey` |
|---|---|---|
| Merges when | The keys match the top entry and the push lands inside `coalesceWindowMs`. | The top entry was recorded under the same key and nothing has happened since: no other push, step, or `seal`. |
| Needs a window | Yes. The window resets on each merge, so a sustained burst keeps merging. | No. |
| What the merged entry keeps | The first batch to undo and the latest to redo. | Undo returns to the state before the first of them. |
| So the ops must | Write an absolute value: move to `x`, not by `dx`. | Nothing: a relative edit is safe here. |

Only the entry the last push created is ever a merge target, and any other history operation closes the
run.

## Batches

`batch` makes one entry of edits made in several calls, by code that need not know of each other:

```ts
history.batch('Set width', () => {
  history.apply(setWidth(12));
  relayout();   // applies ops of its own
}, { coalesceKey: 'width' });
```

It returns what `write` returns. The entry takes the batch's label, and listeners hear one step, once `write` has
returned; a batch that changed nothing pushes nothing. With a `coalesceKey` it folds into the entry on top as
`recordEntry` does under that key, so a slider's drag is one entry.

| Inside `write` | What happens |
|---|---|
| A throw | The batch's edits are taken back, the selection is restored, nothing is recorded, and the error propagates. If an op throws while being taken back, the edits stay applied and are kept as an entry. |
| Another `batch` | It joins the outer entry, whose label and key stand. A throw out of it takes back only its own edits. |
| A step or a stack change (`undo`, `redo`, `goto`, `clear`, `dropRedo`, `restore`, and the rest), or opening or resuming a journal or session | Throws. |
| `serialize()` | Saves the batch so far as the entry it would land as. |

`batch` throws while a journal is active. `write` is synchronous: an edit made after it returns is an entry of its own.
On a scene's history, `scene.history.batch` is `scene.batch`.

## Journals

A journal is a scoped sub-history. Its edits apply to the same adapter, it keeps its own undo and redo
steps while open, and on commit its net forward ops land in the parent as one entry.

```ts
const journal = history.beginJournal({ label: 'Edit text', targetId: node.id });
```

| `BeginJournalOptions` | Meaning |
|---|---|
| `label` | The label of the one entry the journal flushes on commit, unless `commit` names another. |
| `targetId` | A tag naming what the journal is scoped to, typically the id of the node being edited. The engine only carries it. |
| `coalesceWindowMs` | The window for the journal's own entries. Defaults to the parent's. |

A `Journal` has the history's own surface for its entries (`applyOps`, `recordEntry`, `undo`, `redo`,
`dropRedo`, `canUndo`, `canRedo`, `entries`, `seal`, `observe`, `getVersion`, `subscribe`), plus `targetId`,
`forkedAtEntryId`, and its lifecycle:

| Method | What it does |
|---|---|
| `commit(label?)` | Flushes the journal to its parent as one entry. A session made only of entries recorded under one `coalesceKey` folds into the parent's top entry instead, when that entry carries the key and its run is still open. |
| `cancel()` | Takes back every edit made in the journal or in one opened inside it, newest first, and ends it with the journals still open inside it. When an op throws, the edits are made again and every one of them stays open. |
| `suspend()` | Sets the journal aside without ending it. `history.resumeJournal(journal)` re-activates it. |
| `isActive()` | Whether it is the one writing now. |
| `beginJournal(options)` | Opens a journal inside this one. Its commit lands here as one entry. |

- **At most one journal writes to the adapter at a time**, on resume as well as on open.
  `history.activeJournal()` answers which, the innermost when one is open inside another.
- **Commit and cancel are terminal.** Resuming a committed or cancelled journal throws.
- **Staleness is the caller's to check.** Before resuming a suspended journal, compare its `forkedAtEntryId`
  with `history.nextEntryId()` and decide whether the history has moved on too far.

## Sessions

A session records every edit made on a history from one moment, so that they can be taken back together while each
still lands as its own entry. A mode machine opens one for a soft mode it does not journal
([§5.19](../05-input/19-modes-and-capabilities.md)).

```ts
const session = history.beginSession();
```

`beginSession()` throws while a journal is active or another session is open. A `HistorySession`:

| Method | What it does |
|---|---|
| `discard()` | Takes back every edit since the session opened, all or none, restores the selection it opened with, and closes it. The entries pushed since leave the history without becoming redo or a branch, and the stacks and kept branches return to what they were. Does nothing on a closed session. |
| `end()` | Closes the session and keeps its edits. |
| `isOpen()` | Whether it is still recording. |
| `holdsEdits()` | Whether a discard now would take anything back. |

- **`discard` throws while a journal is active**, and while one opened or edited since the session began is
  suspended. The session stays open.
- **When an op throws**, what was taken back is made again and the session stays open.
- **Where the start is out of reach**, because entries were evicted past it or the history was cleared or restored,
  the edits it cannot reach are taken back by one entry labeled `Discard`, and the redo stack is left empty.

## Branches

With `branching: true`, a push made while there is a redo future keeps that future as a branch instead of
dropping it. Undo and redo still walk one line, the current branch.

| Method | What it does |
|---|---|
| `branches()` | The futures that fork from the current entry, oldest first, as `HistoryBranch[]`: `id` (the id of the branch's first entry), `label`, `timestamp`, `length`, and `current` (whether `redo()` would follow it). |
| `switchBranch(id)` | Makes that branch the redo future, keeping the one it replaces. Applies nothing. Throws when no branch of that id forks from the current entry. |
| `dropBranch(id)` | Evicts entry `id` of a kept branch, those after it, and every branch forking from them. A branch goes by its first entry's id, so that evicts it whole. |
| `heldEntryIds()` | The id of every entry on either stack or in any kept branch, those `serialize()` leaves out included. For letting go of what you keep beside each entry once the history no longer holds it. |

An entry evicted by `historyLimit` or `prune` takes along the branches forking from the state before it,
which nothing can return to.

## Persisting

`serialize()` snapshots both stacks as `(name, args)` pairs in a `SerializedHistory`, and `restore(snapshot,
options?)` replaces the stacks with a snapshot's contents.

- **An entry with an op that has no `name` cannot round-trip**, and neither can anything reached only by
  stepping across it. The snapshot keeps the undo entries newer than the last such entry and the redo
  entries nearer than the first, and counts the rest in `droppedEntries`.
- **A `sessionOnly` op is left out and cuts nothing.** An entry of nothing else is skipped, uncounted, and the
  entries on both sides of it stay.
- **Op `args` are carried by reference**, so the snapshot is as serializable as they are. An entry nothing coalesced into
  holds one list as both `forwardOps` and `baseOps`.
- **A coalesced entry also saves its `runs`**: how its two lists divide, and which op of one stands for the same edit as
  which of the other, by count and index. Code that rewrites a snapshot's ops one for one keeps it as it is; code that
  adds, removes, or reorders ops deletes it.
- **The engine knows no op registry.** `restore` rebuilds each op through `rebuildOp(name, args, context)`,
  from the restore's options first and then the history's. It returns the op, `null` for a name it does not
  know, or `{ unresolved: reason }` for one it knows but cannot make usable.

| `RestoreOptions.recovery` | An op nothing rebuilds |
|---|---|
| `'strict'` (the default) | The restore throws `HistoryRestoreError` and the history is left as it was. |
| `'best-effort'` | The op becomes a placeholder that changes nothing, so its entry keeps its place. The report lists it, and `onSkip` is called each time an undo, redo, or goto steps past it. |

`restore` returns a `HistoryRestoreReport`: `restored` (whether the stacks were replaced) and `unresolved`
(each op nothing could rebuild, with its `entryId`, `label`, `name`, `args`, and `reason`). A snapshot of the
wrong shape is refused whole: a strict restore throws, and a best-effort one warns and reports
`restored: false`. Without `branching`, a snapshot's branches are dropped. `restore` does not enforce
`historyLimit`; the cap applies again on the next push.

## Read from

`packages/history/src/index.ts`, `op.ts`, `createSwapOp.ts`, `historyTypes.ts`, `history.ts`, `journal.ts`,
`serialized.ts`, and `restore.ts` (2026-12-12), and `historyTypes.ts` again with `session.ts` (2026-12-31).
