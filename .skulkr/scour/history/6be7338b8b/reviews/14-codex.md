## Failed initial batches invert ops that reported no change
- where: packages/history/src/entryOps.ts:91 (applyAllOrNothing)
- scenario: Apply an absolute move op whose target is already reached, so it reports noop, followed by an op that throws. Rollback runs the move's inverse and writes its captured before-position, changing the scene even though the forward move did nothing.
- evidence: read
- severity: medium
- size: function
- cause: rollback tracks completed calls instead of mutations
- confidence: sure

## Eliding a no-op can erase a successful occurrence of the same op
- where: packages/history/src/entryOps.ts:129 (recordedOps)
- scenario: Pass the same elidable absolute setter twice in one batch. The first call changes the value and the second returns noop. Filtering by object identity removes both occurrences, leaving the change applied without an undo entry.
- evidence: read
- severity: low
- size: function
- cause: no-op bookkeeping uses op identity instead of batch position
- confidence: sure

## Failed redo can undo a journal operation that never ran
- where: packages/history/src/entryOps.ts:72 (settleApart)
- scenario: In a journal coalesce two x edits, add a standalone op that sets y from 0 to 10, then coalesce two y edits from 10 onwards. Commit and undo. On redo let the standalone y setter throw before writing, after the x edit succeeds. The unwind skips the standalone setter but runs the inverse of the later coalesced y run, setting y to 10 even though redo began at y = 0 and never wrote y.
- evidence: read
- severity: medium
- size: design
- cause: fallback settles every nonshared op in the opposite half regardless of which run was reached
- confidence: sure

## A throwing replay-memory transfer leaves the entry on the wrong stack
- where: packages/history/src/walk.ts:109 (stepBack and stepForward)
- scenario: A consumer implements replay memory via save/load and has pass call the receiving op's loader. If that transfer throws during undo of a coalesced edit, the undo ops have already applied but the entry stays on the undo stack. The caller sees an exception and cannot redo the edit even though its state was undone.
- evidence: read
- severity: medium
- size: function
- cause: caller-supplied transfer runs outside rollback and before the stack move
- confidence: sure


## Restoring a wrapped scene op loses the key that pairs its replay memory
- where: packages/history/src/serialized.ts:218 (opToSerial)
- scenario: A scene outer op emits underlying kit ops. The wrapper in packages/core/src/core/scene/outerOps.ts gives those ops a composite key, while the op table in packages/core/src/core/scene/opTable.ts rebuilds the same name and args with the underlying kit key. Commit a journal containing coalesced wrapped edits and other edits with the same underlying kit key. Before saving, the composite keys distinguish the pairs. After restoring, walk's key fallback can pair two formerly distinct edits in positional order when the coalesced batch reordered them, passing replay memory to the wrong edit.
- evidence: read
- severity: medium
- fix: packages/history/src/restore.ts, packages/history/src/snapshotShape.ts
- size: design
- cause: the wire form saves replay state but omits the effective pairing key
- confidence: likely

## Serialized redo ordering is documented in reverse
- where: packages/history/src/serialized.ts:72 (SerializedHistory)
- scenario: Undo B, then undo A. A consumer reading the snapshot sees redoStack as [B, A], but entries().redo is [A, B]. The comment says their ordering matches, so a consumer using the documented order to display or inspect the next redo picks B.
- evidence: read
- severity: low
- size: line
- cause: the wire ordering and public view ordering are conflated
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

<!-- done: 6 findings, files read: 19 -->
