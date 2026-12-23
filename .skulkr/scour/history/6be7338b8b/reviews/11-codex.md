## A failed batch can undo an edit that its no-op never made
- where: packages/history/src/entryOps.ts:91 (applyAllOrNothing)
- scenario: A batch includes an insertion that reports false because the item already exists, followed by an op that throws before writing. Rollback calls the insertion's inverse, which can remove the pre-existing item. Rollback should invert only the operations that changed state.
- evidence: read
- severity: medium
- size: function
- cause: rollback tracks completed calls rather than mutations
- confidence: sure

## A reused op can be dropped from the entry even when one occurrence changed state
- where: packages/history/src/entryOps.ts:129 (recordedOps)
- scenario: A batch runs the same elidable add-if-missing Op twice. The first call adds the item and the second reports noop. Both occurrences are dropped because idle.includes matches the shared object, so the addition cannot be undone.
- evidence: read
- severity: medium
- fix: packages/history/src/entryOps.ts, packages/history/src/recording.ts
- size: function
- cause: no-op elision uses object identity instead of batch position
- confidence: sure

## Pending journal edits can be serialized against the wrong undo baseline
- where: packages/history/src/history.ts:149 (createHistory)
- scenario: Apply a document edit, open a journal, and edit the same value again. Save the current document and history.serialize() before committing the journal. The document contains the journal's value, but the saved history's top entry describes the earlier value. Undo and redo after reload cross the earlier edit and cannot recover the saved value.
- evidence: read
- severity: medium
- fix: packages/history/src/historyTypes.ts
- size: design
- cause: serialization ignores journal edits already applied to the adapter
- confidence: likely

## Cancelling an outer journal can resurrect an edit it already undid
- where: packages/history/src/journal.ts:182 (cancelInside)
- scenario: In an outer journal change x from 0 to 1. In a child change x from 1 to 2 and suspend it. Undo the outer edit, then apply an unrelated y edit in the outer journal, retiring its redo. Cancelling the outer journal now undoes y and then the child's x edit, restoring x to 1. The outer cancellation should restore x to 0. Returning to a saved depth cannot recover the outer entry that would have to be undone after the child.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts, packages/history/src/history.ts
- size: design
- cause: suspended child ancestry is tracked by stack depth only
- confidence: sure

## Restoring a coalesced entry can lose the correspondence needed to transfer replay memory
- where: packages/history/src/serialized.ts:218 (opToSerial)
- scenario: Coalesce two absolute edits keyed by target, with the second batch listing the same two targets in reverse order. Save and restore through a rebuilder that reconstructs apply, invert and replayMemory from the stored arguments but leaves the optional coalesceKey unset. Undo runs the base ops, then passMemory sees two unkeyed ops per half and transfers neither memory. A redo can therefore apply an edit whose undo was skipped. The correspondence survived in the live entry and should survive the snapshot too.
- evidence: read
- severity: medium
- fix: packages/history/src/restore.ts, packages/history/src/walk.ts
- size: design
- cause: wire format omits the pairing information used on replay
- confidence: sure

## A throwing replay-memory handoff leaves an applied step on the wrong stack
- where: packages/history/src/walk.ts:109 (stepBack)
- scenario: A custom coalescing op publishes replay memory through a pass callback that throws when the receiving owner is disposed. Undo applies the inverse successfully and then throws in passMemory before moving the entry to redo or reporting a version change. A retry undoes the same entry again. Redo has the same ordering.
- evidence: read
- severity: medium
- fix: packages/history/src/op.ts
- size: design
- cause: extensible handoff runs after applying but before committing the stack move
- confidence: sure

## Restore accepts snapshots missing the required dropped-entry count
- where: packages/history/src/snapshotShape.ts:35 (snapshotFault)
- scenario: Read a stored wire snapshot whose droppedEntries field was lost or changed to a string. Even strict restore replaces the current stacks and reports success because the validator never checks that field, although SerializedHistory requires it and restore promises to refuse malformed snapshots whole.
- evidence: read
- severity: low
- size: line
- cause: required wire field omitted from shape validation
- confidence: sure

## Eviction callbacks can publish a snapshot with orphaned branches
- where: packages/history/src/forks.ts:85 (evictFloor)
- scenario: In branching history with limit 2, push A and B, undo B, push C to keep B as a future at A, then push D to evict A. An onEvict callback serializing history sees A already removed from undo while the floor still names A's predecessor. The snapshot drops B even though A is about to become the floor and B stays reachable.
- evidence: read
- severity: low
- size: function
- cause: callback runs between removing the undo entry and advancing the floor
- confidence: sure

## Swapping a boolean to false can silently skip the undo entry
- where: packages/history/src/createSwapOp.ts:29 (createSwapOp)
- scenario: Make a swap with before true, after false and emit: value => (enabled = value). The assignment callback typechecks as a void-returning emitter. The swap changes enabled to false but forwards the assignment's false result to history, which interprets it as a no-op and skips the undo entry.
- evidence: read
- severity: medium
- size: line
- cause: apply leaks the void callback's runtime return value
- confidence: sure

## Files read

packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/recording.ts
packages/history/src/restore.ts
packages/history/src/rollback.ts
packages/history/src/serialized.ts
packages/history/src/snapshotShape.ts
packages/history/src/stackTime.ts
packages/history/src/stackView.ts
packages/history/src/textOf.ts
packages/history/src/versionClock.ts
packages/history/src/walk.ts

<!-- done: 9 findings, files read: 19 -->
