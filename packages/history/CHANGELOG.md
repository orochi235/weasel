# @weasel-js/history

## 2.1.0

### Minor Changes

- 68bfe52: `History.dropBranch(id)` evicts a kept branch, reporting its entries through `onEvict`, for a caller that replaced the entry the branch starts with.
  
  <!-- entry: api -->
- a54d1a2: `Journal.dropRedo()` takes away a journal's redo stack, as `History.dropRedo()` does for a history.
  
  <!-- entry: api -->

### Patch Changes

- 476c54b: `history.activeJournal()` answers the innermost journal open, the one that takes edits, when a journal is open inside another.
  
  <!-- entry: fix -->
- 97b9a4a: Canceling a journal undoes its own edits and a nested journal's in the order they were made, counting an edit made two or more journals deep as the latest edit of the journal it sits in.
  
  <!-- entry: fix -->
- f75e50b: `Journal.cancel` now undoes an edit the journal made after undoing past a suspended inner journal's edit before cancelling that inner journal, rather than after it.
  
  <!-- entry: fix -->
- 36d90dc: `Journal.cancel` returns to the state the journal opened on when the journal undid its own edits after a journal inside it last edited.
  
  <!-- entry: fix -->
- 401adfc: When `Journal.cancel` throws while cancelling a suspended journal opened inside it, the enclosing journal now refuses edits while that inner journal is left active.
  
  <!-- entry: fix -->
- d9ec1e1: A journal lets go of each journal opened inside it once that one commits or cancels. A long session opening one per edit no longer holds every finished one's history.
  
  <!-- entry: fix perf -->
- 9590d4f: The docs for `Op.coalesceKey` say keyed ops must write absolute values. A coalesced entry keeps only its first batch to undo and its latest to redo; a relative edit uses `recordEntry`'s `coalesceKey`.
  
  <!-- entry: fix -->
- a236133: `HistoryStep`'s documentation says a `'coalesce'` step's `applied` holds the ops the push brought, and `ops` the whole entry's forward ops after it.
  
  <!-- entry: fix -->
- 91e83b7: A journal is closed by the time its commit notifies the parent history's listeners, so a listener can read `activeJournal()` as null and edit the parent.
  
  <!-- entry: fix -->
- 7eeb8a7: A `goto` that throws and walks back now leaves every entry's recorded selections as they were, so the next undo or redo restores the selection the entry recorded.
  
  <!-- entry: fix -->
- d00660f: A failed undo or redo of a committed journal mixing a coalesced run with other edits returns to where it started, running those edits once.
  
  <!-- entry: fix -->
- 6b38162: An undo or redo that throws partway through a committed journal's entry leaves the state where the step began, even when an op after a coalesced run writes the same field the run does.
  
  <!-- entry: fix -->
- a2d6162: The `coalesce` step `observe` reports for a keyed `recordEntry` run gives the entry's whole forward ops as `ops`, the redo it now holds, rather than only the ops just recorded.
  
  <!-- entry: fix -->
- 700ab8e: Cancelling a journal returns the document to where it opened, even when its own edits followed those of a suspended journal inside it.
  
  <!-- entry: fix -->
- ad00b08: `Journal.commit`'s documentation says that a session recorded under one `coalesceKey` folds into the parent's top entry under that key, keeping its label.
  
  <!-- entry: fix -->
- 48b0e97: An entry committed from a journal whose edits coalesced lists in `touchedIds` the nodes its first edits touched, as it does after a restore.
  
  <!-- entry: fix -->
- 4e8f765: A branching history's `historyLimit` also bounds the entries its kept branches hold. Past it, the oldest branch is evicted through `onEvict`.
  
  <!-- entry: fix behavior -->
- ebe4344: A `subscribe` or `observe` listener that calls `seal()`, `undo()` or `redo()` on hearing a push or a coalesce now ends the coalescing run, so the next keyed edit starts a fresh entry.
  
  <!-- entry: fix -->
- 5181c6a: `createHistory` throws a `RangeError` for `historyLimit: NaN`, which had left the undo stack growing without a cap.
  
  <!-- entry: fix -->
- 0e01499: A listener hearing a nested journal's commit can commit or cancel the journal it committed into.
  
  <!-- entry: fix -->
- ba830cf: `onSkip` from a best-effort restore is no longer called again when a failed undo, redo or goto puts its step back, so each restored op is reported once per step that reaches it.
  
  <!-- entry: fix -->
- b7e677f: A history's own `rebuildOp` answering `undefined` reports the op as unknown during `restore`. It no longer throws a `TypeError`.
  
  <!-- entry: fix -->
- 16fcd20: `recordEntry` keeps its own copy of the ops it is handed, as `applyOps` does. A caller can reuse or clear the array afterward.
  
  <!-- entry: fix -->
- c7d2b8b: The `recordEntry` and `allForwardOps` docs no longer say `Journal.commit` goes through them.
  
  <!-- entry: rank=-5 fix -->
- d19284b: `recordEntry` records an op that names what it `caused` as those ops, as `applyOps` does. Undo and redo return to what it wrote rather than deciding again.
  
  <!-- entry: fix -->
- 639d917: An undo or redo that throws partway leaves the state where it was, for an entry coalesced from batches that listed their ops in different orders.
  
  <!-- entry: fix -->
- 8fd367a: An undo or redo that throws partway through an entry combining a reordered coalesced run with other edits leaves the document as it found it.
  
  <!-- entry: fix -->
- 9919504: An undo or redo that throws partway through a coalesced entry whose ops share a `coalesceKey` leaves every op's target where the step began.
  
  <!-- entry: fix -->
- 5944f1c: A history made without `branching` drops the branches of a snapshot it restores. `branches()` and `switchBranch` offer only its redo stack.
  
  <!-- entry: fix -->
- dfa7e42: `History.restore` refuses a snapshot whose ids lie beyond ±2^52, so entries recorded after it never share an id.
  
  <!-- entry: fix data -->
- 7b32ec5: `History.restore` no longer lowers `nextEntryId`, so entries pushed after restoring an older snapshot never reuse an id the history already handed out.
  
  <!-- entry: fix -->
- 3f14e05: `restore` and `switchBranch` take stacks of any length, where a few hundred thousand entries threw a `RangeError`.
  
  <!-- entry: fix -->
- f02578d: `History.restore` refuses a snapshot naming a negative entry id, floor, branch point or `nextEntryId` as malformed.
  
  <!-- entry: fix -->
- 531347a: `History.restore` refuses a snapshot whose `version` is a BigInt or holds a cycle, rather than throwing a `TypeError`.
  
  <!-- entry: fix -->
- abbefbe: `History.restore` refuses a snapshot that names one entry id twice. Its undo stack, redo stack, and branches are checked together.
  
  <!-- entry: fix -->
- cc953a6: `History.restore` refuses a snapshot with a branch forking from an entry it does not hold. Such a branch could never be reached or evicted.
  
  <!-- entry: fix -->
- 6ae8077: `restore` refuses a snapshot holding a branch no walk from its stacks reaches, or an entry whose id is the snapshot's floor.
  
  <!-- entry: fix data -->
- 52fadaa: A restored entry now keeps every op its two halves shared, not only a shared prefix and suffix, so a failed undo or redo after a restore no longer applies such an op twice.
  
  <!-- entry: fix -->
- 8069d26: Restoring into a history without `branching` no longer rebuilds the branches it drops. An op only a dropped branch holds no longer fails a strict restore or appears in `unresolved`.
  
  <!-- entry: fix -->
- 33500c1: A restored branching history holding more branch entries than `historyLimit` evicts the oldest branches on its next push.
  
  <!-- entry: fix -->
- 1304878: `resumeJournal` throws for a journal another history opened, leaving it suspended. That history's own undo and edits stay guarded while the journal is open.
  
  <!-- entry: fix -->
- 0783b76: `resumeJournal` now refuses a nested journal when called on a history its enclosing journals were not opened on, as it already did for a journal opened directly on another history.
  
  <!-- entry: fix -->
- c5b62dd: Cancelling or committing a journal that was suspended now ends the parent history's coalescing run, so a later edit no longer merges into an entry pushed while the journal was suspended.
  
  <!-- entry: fix -->
- 044daae: A journal's first edit after it resumes starts a new entry, so undoing it returns to what the parent changed while the journal was suspended.
  
  <!-- entry: fix -->
- a246d5f: An edit made while a journal is suspended starts a new undo entry. It no longer merges into the entry from before the journal opened, so undoing it leaves the journal's edits in place.
  
  <!-- entry: fix -->
- e9dfb37: A step that fails partway rethrows its own error even when an op's `invert()` throws during the rollback. The rest of the step is still taken back, and the inverse that could not be built is logged.
  
  <!-- entry: fix -->
- ae113b2: A failed step finishes unwinding when an op or `onEvict` throws a value with no text, such as an object with no prototype.
  
  <!-- entry: fix -->
- Updated dependencies [bee2a8d]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [76886ea]
- Updated dependencies [86f1d48]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [1ad64bc]
- Updated dependencies [ddbbc6c]
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- 6943c8d: `swapOp` is `createSwapOp` in `@weasel-js/history` and core's re-export, spelled like the other op factories.
  
  Prefs' own `swapOp` in `@weasel-js/prefs/edit` keeps its name.
  
  ```ts
  // before
  history.apply(swapOp({ name: 'rename', label: 'Rename', before, after, emit }));
  // after
  history.apply(createSwapOp({ name: 'rename', label: 'Rename', before, after, emit }));
  ```
  
  <!-- entry: breaking api -->
- 19d0c9f: `History.currentEntryId()` is `nextEntryId()`: it always returned the id the next pushed entry will take, not one an entry already has.
  
  ```ts
  // before
  const forkPoint = history.currentEntryId();
  // after
  const forkPoint = history.nextEntryId();
  ```
  
  <!-- entry: breaking api -->
- aedb49f: `History.restore` refuses a snapshot naming an op it cannot rebuild, and returns a report of what it restored.
  
  This is a breaking change. A strict restore, the default, throws `HistoryRestoreError`, whose `report.unresolved` lists each op with its entry and reason, and leaves the history as it was. `{ recovery: 'best-effort' }` puts a placeholder that changes nothing in each such op's place, as every restore did before, lists them in the returned report, and calls `onSkip` each time an undo or redo steps past one. A `rebuildOp` hook is now passed a third argument naming the op's entry and the recovery, and may answer `{ unresolved: reason }`.
  
  ```ts
  // before
  history.restore(saved);
  // after: strict, or keep what can be kept
  try {
    history.restore(saved);
  } catch (err) {
    if (!(err instanceof HistoryRestoreError)) throw err;
    const { unresolved } = history.restore(saved, { recovery: 'best-effort', onSkip: log });
  }
  ```
  
  <!-- entry: rank=10 breaking api behavior -->
- 22b57c5: `touchedIdsFromOps` is `touchedIdsOf`: the node ids an op list touches.
  
  ```ts
  // before
  const ids = touchedIdsFromOps(ops);
  // after
  const ids = touchedIdsOf(ops);
  ```
  
  <!-- entry: breaking api -->
- 67f9f88: A journal applies ops with `applyOps`, the same name its `History` uses; `Journal.applyBatch` is gone.
  
  ```ts
  // before
  journal.applyBatch(ops, 'Rename');
  // after
  journal.applyOps(ops, 'Rename');
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 0e9f123: `HistoryEntry.touchedIds` is always present, so reading it needs no `?.` or `!`.
  
  <!-- entry: api -->
- 53a1558: `History.restore` takes a `rebuildOp`, asked before the history's own, for ops an owner learns to rebuild only after creating it.
  
  ```ts
  history.restore(saved, { rebuildOp: (name, args) => (name === 'my:op' ? myOp(args) : null) });
  ```
  
  <!-- entry: api -->
- c6f965b: Each entry `History.observe` reports carries `applied`: the ops that step applied for it, an undo's inverses included.
  
  Applying them in order to a copy of the state the step started from makes the same change: a push's or a coalesce's ops, a redo's forward ops, an undo's inverses newest first, and nothing for a step that only moved the stacks (`prune`, `drop`, `branch`, `clear`, `restore`). `ops` stays the entry's forward ops.
  
  ```ts
  history.observe((step) => {
    send(step.entries.flatMap((e) => e.applied).map((op) => ({ name: op.name!, args: op.args })));
  });
  ```
  
  <!-- entry: rank=5 api -->
- bc67ae1: A journal's `commit()` labels its entry with the `label` it was opened with when it names none.
  
  `commit('Edit Path')` still names the entry itself.
  
  <!-- entry: api fix -->

### Patch Changes

- 8887919: `Journal.cancel()` unwinds the journals open inside it latest edit first. It had gone by the order they were opened.
  
  <!-- entry: fix -->
- 9078cfb: `history.goto(n)` throws a `RangeError` for an `n` that is NaN, not a whole number, below 0, or past the last entry.
  
  Calls that used to pass silently now throw. A timeline that can be clicked after the stack shrinks clamps its target before calling.
  
  <!-- entry: fix behavior -->
- ff75b6f: A `goto` that throws and cannot walk back reports its step to `observe`. The step lists every op both walks applied, so a listener mirroring the history through `applied` stays in step.
  
  <!-- entry: fix -->
- a2f20ae: `History.apply()`, `applyOps()`, `recordEntry()` and `restore()` throw while a journal is active, as `undo()` does. An edit can no longer land beneath the journal's later commit.
  
  <!-- entry: fix -->
- fb96bd3: `History.restore()` refuses a snapshot whose `version` is not 1. It throws `HistoryRestoreError` when strict and reports `restored: false` when best-effort, as a scene snapshot in an unsupported version is refused.
  
  <!-- entry: fix -->
- 17fa534: A restored history numbers new entries past its floor and every branch's fork point. A new entry can no longer take an id that kept branches fork from.
  
  <!-- entry: fix -->
- f50c6d9: `History.restore()` refuses a snapshot holding a branch with no entries. `branches()` and `switchBranch()` had thrown a `TypeError` on one later.
  
  <!-- entry: fix -->
- 4fb24ca: `History.restore` refuses a snapshot of the wrong shape with `HistoryRestoreError` and leaves the history as it was.
  
  A best-effort restore warns and reports `restored: false` instead.
  
  <!-- entry: fix data -->
- 10dd276: An undo or redo whose `HistorySelection.set` throws still moves its entry and notifies subscribers. The next undo no longer inverts the same entry twice.
  
  <!-- entry: fix -->
- 3c7a87a: `Journal.suspend()` throws while a journal opened inside it is still active, so a history never has an open journal it does not count.
  
  <!-- entry: fix -->
- 1b00300: The inverse of a `createSwapOp` op carries the op's `name` and swapped `args`. An `observe` listener can read what an undo of a swap applied.
  
  <!-- entry: fix -->
- 2e12700: `History.undo()`, `redo()` and `goto()` throw while a journal is active even when there is nothing to step, as they do when there is.
  
  <!-- entry: fix -->
- Updated dependencies [84028cb]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [e6871f1]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [5202a9f]
  - @weasel-js/registry@2.0.0

## 1.19.1

### Minor Changes

- de8f829: `Journal.recordEntry` records ops that have already applied as an entry of the journal's own, as `History.recordEntry` does on a history.
  
  <!-- entry: api -->

### Patch Changes

- 11a14fb: An edit made after the system clock is set back, as a machine waking to a corrected time does, is an undo step of its own.
  
  <!-- entry: fix -->
- 49caa4b: A journal whose entries all share one `coalesceKey` commits under that key, joining the parent's entry of the same run.
  
  A text box drawn and then typed into inside a mode stays one undo entry this way.
  
  <!-- entry: fix behavior -->
- c2f8f12: `History.undo`, `redo` and `goto` throw while a journal is active, as `beginJournal` does, rather than stepping the stack under the journal's edits.
  
  <!-- entry: fix -->
- Updated dependencies [8562ebe]
  - @weasel-js/registry@1.19.1

## 1.19.0

### Patch Changes

- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- 707636a: Fixes to the editor's page stepping, forge's API panel, and labkit's job readout and undo across marks and settings.
  
  - `usePages().step` steps from the page the view is on or was last on. Before, from the gap between pages the next page was always the first and the previous one always the last. A view that has never been on a page steps to the first page either way, and `add` puts a new page after the last one there rather than after page 1. `shown` still falls back to the first page.
  - forge's API panel escapes a quote inside a string literal type it prints from TypeDoc's JSON (an overload's signature), showing `'it\'s'` rather than `'it's'`.
  - `<JobProgress>` sizes its count for the job's total, so the failure count and Cancel button after it stay put as the count gains digits.
  - A new change to a trial's marks drops what its settings, state or scene history could redo, and a new change there drops what the marks could redo. Before, Redo could reapply an undone mark over a later settings change, or the reverse. A `TrialHistorySource` without `undoStamp` and the new optional `dropRedo` keeps the old behavior. `AnnotationsApi` gains `dropRedo`.
  - `<TrialSceneCanvas>` stamps its scene's edits on the same clock as the marks, so a scene edit and a mark made in the same millisecond undo and redo in the order they were made.
  - `History.dropRedo()` (and `scene.history.dropRedo()`) takes the redo stack away and keeps the undo stack, as a push does: a branching history keeps it as a branch, any other evicts it. `History.observe` reports it as a `'drop'` step. A `History` implemented outside weasel needs the new method.
- Updated dependencies [b188aea]
  - @weasel-js/registry@1.18.2

## 1.18.1

### Patch Changes

- @weasel-js/registry@1.18.1

## 1.18.0

### Patch Changes

- c02f028: Fix scene and history edge cases found in a fourth audit pass:
  
  - Canceling a journal also cancels a suspended journal opened inside it, committing one refuses while such a journal is open, and `resumeJournal` resumes a nested journal inside its active parent.
  - Undoing a delete restores the node as it was when removed, not the copy the op was built from.
  - `jumpToHistoryIndex` with a fractional or NaN index returns `false` and notifies no one.
  - `loadState` with a snapshot that cannot be built throws without wiping the current document or its history.
  - A coalesced history entry keeps every id it touched across `serialize` and `restore`.
  - Undo and redo skip a hide or lock of a node an untracked edit removed, instead of throwing.
- 12c538a: The select tool reads a `'single'` press as a replace rather than as an extend-click, so `extendClickLocked` no longer refuses one. `beginJournal`'s `coalesceWindowMs` takes a function, as `createHistory`'s does. A menu arrow key that leaves the highlight where it was no longer notifies subscribers or clears the typeahead buffer.
- Updated dependencies [b93c1dd]
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- c08dc7d: `goto` ignores a depth that is not a whole number, and `timestampAt` answers `undefined` for one. `goto(1.5)` used to undo past the depth and redo one entry back, and `goto(NaN)` reported an empty step; `timestampAt(0.5)` threw.
- 963e595: A journal with another journal still active inside it now cancels that one along with its own entries, and refuses to commit (throwing, as opening a second journal does) until it is committed, canceled or suspended. Before, cancel left the inner journal's edits applied and the inner journal open, and commit recorded an entry that did not include them, so undoing it did not return to where the outer journal began.
- @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/registry@1.17.1

## 1.17.0

### Patch Changes

- b37adcc: A journal's commit recorded its entry with separate forward and base op lists even when nothing inside the journal coalesced, so the parent treated it as a coalesced entry. When undoing or redoing that entry threw partway, the unwind replayed the entry's other half on top of undoing what had run, and an op that is not idempotent landed twice. The commit now records one list for both halves when every entry inside the journal holds one.
- 8bcf2c8: A history restored from `serialize()` treated every entry as coalesced, since its forward and base ops came back as two separate lists. When an undo or redo of such an entry threw partway, the unwind then replayed the entry's other half on top of undoing what had run, so an op that is not idempotent (an insert, an increment) landed twice. `restore` now shares one list between the halves when they serialize the same, as the live entry did.
- @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- 25a1ff7: A bare scene call allocates less: it opens its edit mode and pose-write label without building closures, `history.apply` keeps the one-op array it builds rather than copying it, a history push builds its step only when something observes steps, an emitter reuses its listener array until the listeners change, and the pose-write log skips its flush when nothing is pending. `scene.setPose` takes about 10 ns less, 0.24 µs on an M3 Max (9 interleaved runs). Nothing observable changes; `history.applyOps` still copies the array it is handed.
- Updated dependencies [25a1ff7]
  - @weasel-js/registry@1.16.1

## 1.16.0

### Patch Changes

- @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [f1906a8]
  - @weasel-js/registry@1.15.2

## 1.15.1

### Patch Changes

- @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 8461e7b: `NodeGates.hidden` and `NodeGates.locked` take the node itself as well as its id, and answer the same for
  either; a walk that already holds the node saves looking it up. The pick walk now hands them its
  candidates, decides a marquee from a node's bounds before building anything to test its outline, and no
  longer allocates per candidate. Scene edits and history pushes allocate less per op. No result changes.
- 35f0277: `Journal.observe(listener)` reports each change to a journal's own entries, as `History.observe` does for a
  history's, and `History.activeJournal()` (optional on the interface) answers the journal open on a history, or
  `null`.
- 1de1aab: The Smudge brush now smudges text: a text node it may push (selected, or any unlocked, shown one while nothing is
  selected) is converted to outlines, as Create Outlines does, the moment the brush touches it, and its paths are
  smudged from then on. Conversion and smudge are one undo entry labeled "Smudge brush", and Escape mid-stroke puts the
  text back. Text whose face has no outlines is left alone, and the user is told once per stroke. In a host with no
  `createOutlinesAdapter` dep, text is skipped. A selected group is now smudged as its path leaves.
  
  `applyCreateOutlines(adapter, ids?)` converts the given text nodes rather than only the selection.
  
  A journal can now open inside another (`Journal.beginJournal`), and `scene.history.beginJournal` opens inside the
  journal edits are going to when there is one, so a gesture journaled during a mode lands in the mode's journal as one
  entry. A journal opened on `scene.history` now takes the scene's `applyBatch` edits without an active-journal accessor.
  
  New `notices` dep (`NoticesDep`, published with `useNotices`): where an action tells the user something went wrong.
  Create Outlines, Outline Stroke, Pathfinder, and the Smudge brush report text they cannot outline through it, and fall
  back to the console without it.
- @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- 4bba14d: A scene's `add` and `remove` cost less again: a history builds the step it reports only when something observes its steps, and expands caused ops only when an op has them; a remove narrows an empty selection without building node gates; an empty pose-removal drain returns early; and a `kit:add` payload takes its optional fields by assignment. An emitter with no listeners now returns from `emit` without copying its listener set.
- Updated dependencies [4bba14d]
  - @weasel-js/registry@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/registry@1.14.1

## 1.14.0

### Patch Changes

- @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- 312eb35: Themes can be edited. `forkTheme`, `setThemeValue` (by a `ThemePath` such as
  `['roles', 'accent', 'fill']` or `['series', 2]`), `addThemeRole`, `renameThemeRole`, and
  `removeThemeRole` return a new theme and leave the one given alone, so a shipped theme is never
  changed; `editableTheme` forks a shipped theme and passes a custom one through. `DiagramTheme` takes
  `roleLabels`, the names of roles beyond the shipped six, and `themeRoles(theme)` lists every role
  with its name. A removed role's shapes are drawn in the default role. `parseDiagramTheme` and
  `themeToJson` read and write `.weasel-theme.json` files, and a bad file comes back as errors naming
  each bad value by its path. `applyDiagramTheme` takes `{ coalesceKey, from }`.
  
  Applying a theme whose font size differs from the scene's moves existing text by the step between
  them: shape rows, titles, and connector labels keep their offset from the body size.
  `setDiagramFontSize(scene, ids, size)` sets a shape's or connector's text size by hand and records
  it in the trait's new `ownFont` (`FontField`), which a theme's size change then leaves and choosing
  a role keeps. A body whose text changes size is laid out again in the same undo entry: it grows
  to fit its rows and never shrinks. A body built from text rows alone records how it stacks them
  as `DiagramNode.body`, its rows carrying `bodyRow`; `relayoutBodies` lays such bodies out again,
  and `rendererMeasure` measures text from the registered font as the renderer draws it.
  
  Core's `scene.batch(label, fn, { coalesceKey })` folds a batch into the undo entry before it when
  that one was recorded under the same key and nothing came between, so a run of batches, such as a
  color dragged, undoes as one entry back to the state before the first. Unlike an op's own key it
  needs no `coalesceWindowMs`; `scene.history.seal()` ends the run. `@weasel-js/history`'s
  `recordEntry` takes the same `coalesceKey`.
  
  weaselchart's Format › Theme › Edit Theme… opens a Theme panel: every role's colors, with roles
  added, renamed, and removed (not the default), the connector, label, container, lane, page, and
  series colors, and the font. The Style panel gains Text size. The chart recolors as a color is dragged, and one undo takes back the
  drag. The first edit to a shipped theme copies it into the chart as "<name> (edited)". Import
  Theme… and Export Theme… move a theme between charts.
- 2eb0370: The devtools hook serves two more requests, still under protocol 1. `get-registry` describes what a
  canvas has registered: its tools and preset contributions with their bindings, its actions, the dep
  names its registry answers, and its node routing kinds. `get-history` hands back the scene's history
  steps since a cursor — each push, merge, undo, redo or jump, with the ops it carried and where the
  history stood — from a rolling buffer of 200 that records in dev builds and in production while a
  panel is connected. `changed` reports both as the new `registry` and `history` areas. See
  `docs/devtools.md`.
  
  `History` gains `observe(listener)`, which hears what each change to the stacks was, and
  `touchedIdsFromOps` is exported from `@weasel-js/history`. A hand-written `History` implementation
  must add `observe`. `DepRegistry` gains an optional `list()` naming every dep it answers.
- @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- 681c3f9: `createHistory`'s `coalesceWindowMs` also takes a function, called at each push, so the window can change after the history is made; a journal the history begins reads the same function. `PrefSchemaEditor` passes one, so a change to the `history.coalesceMs` kit setting reaches an editor that is already open instead of waiting for it to remount.
- Updated dependencies [304f53a]
- Updated dependencies [63b310c]
- Updated dependencies [1be2ea9]
  - @weasel-js/registry@1.11.0

## 1.10.1

### Patch Changes

- b8bfb2d: History and its journals, `createSelectionStore`, a record cache's `subscribe` and `onOverruled`, `createPaintedCursorState`, and `useFrameClock` notify through `createEmitter()` from `@weasel-js/registry`, as every other store in the kit does. Each of these packages now depends on `@weasel-js/registry`.
  
  What changes for a consumer: a listener that throws no longer throws into whatever caused the notify, such as `applyOps`, `setSelection`, `set`, or a frame of the clock. The error goes to `console.error`, and the listeners after it still run. A notify also walks the listeners held when it began, so one added during a pass waits for the next.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- Updated dependencies [886380f]
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- b3f1e4a: history: `swapOp` builds an op that swaps one whole value for another and carries both as `args`, so a serialized history can rebuild the step. `@weasel-js/core` re-exports it with `SwapArgs` and `SwapOpOptions`. `PrefSchemaEditor`'s own swap is now a call to it.
  
  forge: the CSS Vars panel keeps an undo history of a trial's edits. Undo and Redo sit beside the filter, and Mod+Z / Shift+Mod+Z step from anywhere in the panel except the filter's text. Typing a value is one step, and so is a scale edit with every token it regenerates. The steps are kept with the trial, so they outlive a reload, held to the last 100. Saving scales into the theme forgets them. A trial's scale edits are kept with the trial now (`fg-css-vars-scales` was lab-wide), so a scale edited in one trial no longer shows in another.
- 5996856: core: an undo entry now holds the scene's own ops whichever way the edit was made. `scene.applyBatch`, `scene.history.apply`, and a scene journal record the `kit:*` ops their ops caused, and beside them any op that wrote no scene state, such as a selection change. Undo and redo of such an entry restore what was written and no longer call the adapter the batch was applied with.
  
  Breaking:
  
  - `scene.carry` is removed. A pose an adapter writes beside the one it was asked for is an ordinary `scene.setPose`, and the entry holds it.
  - `scene.applyBatch` inside `scene.batch` joins that batch's entry. It used to push an entry of its own ahead of the batch's.
  - A journal opened on a history other than the scene's reverts in place. Its undo, redo, and cancel used to replay through the adapter and leave `setPose` and `update` entries on the scene's undo stack.
  - `scene.serializeHistory()` returns a `SerializedSceneHistory`, which carries `form: 2`, and `scene.restoreHistory` drops a snapshot without it. A history persisted by an earlier version is not restored.
  
  history: an `Op` may define `caused()`, which names the ops its entry records in its place once it has applied. An entry's `touchedIds` now also reads `args.nodes[].id`.

## 1.9.4

### Patch Changes

- 41a4b4e: An op that gives a container its layout by calling `adapter.setLayout` itself now arranges the container in the same undo step, on a scene that had no layout before; only `createSetLayoutOp` did. `Op` gains `elideNoop`: an op carrying it is left out of the recorded entry when its first apply reports a no-op, which is how the scene's arrange op stays out of edits that needed no arranging.
- b48fd2c: A branching history with a `historyLimit` (or after `prune`) offered branches from a state it could no longer return to: with the undo stack emptied down to the evicted entries, `branches()` listed futures that forked from the original start, and redoing one applied it on top of the evicted edits. The history now tracks the floor the evictions leave. An evicted entry takes along the branches that forked from the state before it and keeps the ones that fork from the state it leaves, which is the reverse of what eviction dropped before. `SerializedHistory` gains an optional `floor` so a restored history files those branches in the same place; a snapshot without it reads as before.
- a97ba6f: `serialize()` left an entry with a nameless op out of the snapshot and kept the entries on its far side, so after `restore` an undo stepped underneath a change that was still applied and could no longer be undone. The snapshot is now cut there: it keeps the undo entries newer than the last such entry, the redo entries nearer than the first, and the branches that fork from an entry it kept, and `droppedEntries` counts everything left out. A history holding a nameless entry reloads with less to undo than it did before.
- fb297fb: An undo, redo, or `goto` whose op threw used to drop the entry from both stacks and leave the ops that had already run applied, so the edit could be neither undone nor redone. A step is now all-or-nothing: the ops that ran are inverted, the entry stays on the stack it was on, and the error still propagates. `applyOps` does the same for a batch that throws partway, and `scene.undo`, `scene.redo`, and `scene.jumpToHistoryIndex` also revert the scene writes of an op that threw partway through its own.
- f26bf6f: A journal whose pushes coalesced committed an entry that undid only the last of them: two same-key edits inside the coalesce window, then `commit`, then undo on the parent, stopped at the value between the two. `Journal.commit` now hands the parent both halves of each entry, so undo returns to the state the session opened on and redo to the one it closed on.
- cae90d2: The docs for `History.serialize()` and `SerializedHistory` called the snapshot structured-clone-safe. It is only as serializable as the op `args` it carries by reference: a scene's remove entry holds a node's live functions, which `JSON.stringify` drops and IndexedDB rejects with `DataCloneError`. The docs now say so.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.1

### Patch Changes

- 412e53a: `createHistory(adapter, { branching: true })` keeps the redo future when a push is made while there is one, instead of dropping it. Undo and redo still walk one line, the current branch; `branches()` lists the futures forking from the current entry, and `switchBranch(id)` makes one of them the redo future, keeping the one it replaces. An entry evicted by `historyLimit` or `prune` evicts the branches forking from it, each through `onEvict`, and `serialize()`/`restore()` carry them. Off by default, where nothing changes.
- 6d800fb: A history can now be read and moved by time, using each entry's `timestamp` (taken from `now()`, which a caller can point at any clock). `timestampAt(i)` reads an entry's stamp in time order without allocating, `depthAt(t)` gives the undo depth at time `t`, so `goto(depthAt(t))` seeks either way, and `prune(t)` evicts undo entries stamped before `t` through `onEvict`, never touching redo. Serialized entries now carry `timestamp`, which `restore()` used to reset to 0. `goto` to the depth it is already at no longer notifies subscribers.

## 1.8.0

No changes in this release.

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

No changes in this release.

## 1.7.0

### Patch Changes

- 7c3cc5d: A `Journal` can now be observed and coalesces like its parent. It gains `subscribe` and `getVersion` (ready for `useSyncExternalStore`), which fire on every apply, undo, redo and coalesce inside the session and on each lifecycle transition, and `seal`, which ends a coalescing run as `History.seal` does. A journal now inherits its parent's `coalesceWindowMs`, clock and debug logger, so a session whose ops carry a `coalesceKey` merges rapid edits where it previously never did; pass `coalesceWindowMs: 0` to `beginJournal` to keep every push separate.
  
  `HistoryEntry.pushes` says how many pushes an entry holds: 1 when pushed once, plus one for each push coalesced into it. It round-trips through `serialize`/`restore`; snapshots written before it read as 1.
  
  The journals a `Scene` hands out forward all three new members.

## 1.6.1

No changes in this release.

## 1.6.0

## 1.5.2

### Patch Changes

- 24a2dae: Close the places where two tiers spelled one concept differently.
  
  **A fixed pan bug.** `viewport.dragPan` fell back from `drag.screenDelta` to
  the world `drag.delta` and then divided by the zoom anyway, panning at
  1/scale² for any event source that supplies no `clientX`/`clientY` — which is
  every synthesized `InputEvent`, since those fields are optional. It now
  reconstructs the client delta exactly, by undoing each end of the world delta
  against the view that produced it.
  
  **Breaking, renames.** `ClickEvent`, `DoubleClickEvent` and `ContextMenuEvent`
  carry their world point as `x`/`y`, matching every other kind in `InputEvent`;
  `worldX`/`worldY` are gone, and a consumer who set `x`/`y` no longer silently
  lands at the origin. All three now also carry `clientX`/`clientY`, so a
  context-menu action can finally read `ctx.screen` — the case that surface was
  added for. The renderer's `Mat3` is `GlMat3`, freeing `Mat3` to mean geom's
  affine in a file that imports from both. `translatePolygonInPlace` is
  gone: it was the one sanctioned writer into a committed path's coord buffer,
  documented as overlay-only, and nothing called it. `@weasel-js/font` exports `FontStyle`
  in place of `OutlineFontStyle`. `@weasel-js/labkit` no longer exports
  `useOrbit`, `OrbitView`, `Vec3` or their helpers: `@weasel-js/kernel3d` owns
  the orbit camera and `@weasel-js/geom/3d` owns `Vec3`. `ToolCtx.screenPoint`
  was declared and never written by anything; it is gone.
  
  **Breaking, types narrowed.** geom's `Mat3` and `Box` are readonly tuples,
  matching the reason `geom/3d` already gives for its own. `History.entries()`
  returns `readonly` arrays, which is what its docstring always asked callers to
  assume.
  
  **One type where there were two.** `@weasel-js/svg`'s `Matrix` is geom's
  `Mat3`, and its duplicate `multiply` is geom's; `SvgStroke.width` is
  `ScreenLength` rather than that union written out again. `kernel3d`'s
  `ViewportRect` is `ScreenBox` — one rectangle spelling instead of `w`/`h`
  beside `width`/`height` eight lines apart. The renderer's `View` is routing's.
  Core's `Vec2` is routing's `Point2`, and `Pt` is gone from the barrel.
  
  **Additions.** `oklchDegToHex` / `hexToOklchDeg` / `OklchDeg` in
  `@weasel-js/paint` — the degrees-and-hex form `@weasel-js/ui` and
  `@weasel-js/theme` had each built for themselves. `srgbFloatToOklab`, for
  callers holding 0..1 floats; feeding those to `srgbU8ToOklab` truncated where
  paint's own internal conversion rounds. `mat3.toAffine` / `mat3.fromAffine`
  name the repack between the GL layout and geom's.
  
  **Corrections.** `RECT_POSE_DESCRIPTOR` implements `getRotation`, so a pose it
  rotated no longer reports itself unrotated to `useResize` and to diagram's port
  placement. `ToolDef.capabilities` is documented as reaching
  `Tool.eligibility.capabilities`, which is where it actually goes — following
  the old text gave `undefined`, and `eligibleForMode` turns that into a tool
  that vanishes from every mode. `MultitouchEvent.centroid` is documented as
  canvas-local, which is what the dispatcher hands over. `drag.points` is a
  snapshot on `onEnd` rather than the dispatcher's live accumulator.
  
  `tsconfig.json` now typechecks `packages/routing`, `cursor`, `bidi` and
  `loupe`, which it had never included.

## 1.5.1

### Patch Changes

- 229a16a: Add `scene.untracked(fn)`, which applies scene mutations without recording them, for writes that are not edits, such as a simulation stepping poses each frame. It notifies once, reverts on throw, and refuses `applyBatch` and `history.apply` / `applyOps`. Undo never restores an untracked write; undoing the next recorded change lands on the pose the untracked writes left.
  
  Add `History.seal()`, which ends the current coalescing run so the next entry is pushed fresh. This adds a member to the `History` interface, so a hand-written implementation of it must add `seal`.

## 1.5.0

## 1.4.4

## 1.4.3

## 1.4.2

## 1.4.1

## 1.4.0

## 1.3.0

### Patch Changes

- 20097e6: Declare `sideEffects` on the five packages that were missing it, so bundlers
  can tree-shake unused exports instead of assuming every module does work at
  import time.
  
  `gestures`, `history`, `modes`, and `hud` are `false` — none of them touch a
  global or run anything at module scope. `labkit` is `["*.css"]`, matching
  `ui` and `theme`: its JS is side-effect-free, but a blanket `false` lets a
  bundler drop the `@weasel-js/labkit/styles.css` import a consumer wrote by
  hand, and the page then renders unstyled with no error anywhere.

## 1.2.0

### Patch Changes

- 7c202d2: Put the selection on the scene, and restore it on undo.

  `scene.getSelection()` / `scene.setSelection()` own the transient set of active
  ids. It is not document content — `toJSON` never carries it — but every history
  entry now records the selection its edit was made under, so undo and redo put
  back what was selected. Changing the selection is still never an undo step of
  its own.

  Undoing a boolean op used to leave the selection pointing at the result node
  undo had just deleted; deleting a multi-selection and undoing left it empty.

  `useSelection({ scene })` keeps the selection on the scene rather than in the
  hook. `<SceneCanvas>` does that by default, so every view over one scene shares
  a selection; a `<CanvasView>` opts out with `selection` / `selectionOptions`.

  `@weasel-js/history` gains `CreateHistoryOptions.selection`, a get/set pair the
  engine reads and writes on the way past — supply it and entries carry
  `selectionBefore` / `selectionAfter`, omit it and the engine touches selection
  never. `recordEntry` takes the pre-batch selection as an option, because by the
  time it runs the live selection has already moved on.

  `defaultCommitAdapter` carries `getSelection` / `setSelection` now, so
  selection-carrying ops replay without splicing `SelectionApi.adapterMethods`
  over it.

## 1.1.0

## 1.0.4

### Patch Changes

- bd42540: Fixes seven correctness faults found by review of the pure-logic packages.

  **geom.** `pathToMultiPolygon` handed every ring to `polygon-clipping` as its
  own polygon, and the polygons of a MultiPolygon are unioned — so a path with
  holes arrived at the clipper solid, and the path's `fillRule` was never read at
  all. Rings are now grouped into outer + hole polygons by containment, under
  either fill rule. `flattenCubic` could not terminate on a non-finite control
  point or a non-positive tolerance; it now treats a non-finite deviation as flat
  and caps subdivision at 16 levels, which is far beyond what any terminating
  call reaches, so flattened geometry is unchanged. `approxEq` called every
  finite number equal to an infinity while calling two identical infinities
  unequal. `invert` judged the determinant against an absolute epsilon, rejecting
  a well-conditioned uniform 1e-7 scale while accepting a large matrix whose
  determinant is pure cancellation; the test is now relative to the squared
  column norms, and a non-finite matrix returns null instead of NaNs.

  **history.** Coalescing merged into whatever entry the undo stack left on top,
  so an edit made after an undo could rewrite an older entry in place — leaving
  one entry, still under the older label, that a single undo stepped past. A
  merge target is now the entry the last push created and nothing else.
  `resumeJournal` ignored which journal was active, letting two journals write to
  the same adapter with independent inner histories; it now refuses while another
  is active.

  **gestures.** `parseRoute` fills an omitted arg slot with the `'*'` wildcard for
  gestures whose descriptor declares no default. `formatRoute` re-emitted it
  (`[*:*] drop` came back as `[*:*] drop(*)`, so format ∘ parse was not
  idempotent) and `describeRoute` printed it literally ("the user drops \* content
  onto the canvas"). Both now treat it as the wildcard it is. `LongPressEvent` and
  `LongPressSpec` — the one arm of the public `InputEvent` / `GestureSpec` unions
  the barrel never named — are exported.

## 1.0.3

### Patch Changes

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

## 1.0.2

## 1.0.1

## 1.0.0

## 0.8.0

## 0.7.2

### Patch Changes

- 8bc719a: Every package now declares `engines.node: ">=22"`, up from `">=20"`. Node 20
  reached end of life on 2026-04-30, so the old floor advertised support for a
  runtime that no longer receives security patches — a claim in each published
  tarball that had quietly stopped being true. `@weasel-js/labkit` had no `engines`
  field at all and now matches its siblings.

  Nothing in the kit required a Node 20 feature, so this changes what is promised
  rather than what runs. CI tests both ends of the range: the 22 floor and the 24
  Active LTS the release and docs workflows build on.

## 0.7.1

## 0.7.0

## 0.6.0

## 0.5.1

## 0.5.0
