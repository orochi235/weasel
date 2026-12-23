## A failed batch inverts operations that reported no change
- where: packages/history/src/entryOps.ts:91 (applyAllOrNothing)
- scenario: A batch starts with a conditional write that reports noop because its target already has the requested value, then another op throws. Rollback still calls the conditional write's inverse, which can write a different value into the adapter even though the failed batch never changed that target.
- evidence: read
- severity: medium
- size: function
- cause: rollback tracks completed calls, including no-ops
- confidence: sure

## Reusing an elidable op within a batch drops its successful occurrence
- where: packages/history/src/entryOps.ts:129 (recordedOps)
- scenario: Pass the same elidable “ensure item exists” op twice to applyOps. The first call inserts the item and the second reports noop because it already exists. Membership in idle removes both occurrences, so the insertion has no undo entry.
- evidence: read
- severity: medium
- size: function
- cause: no-op tracking uses object identity instead of batch position
- confidence: sure

## A failed undo can reapply coalesced edits it never reached
- where: packages/history/src/entryOps.ts:72 (settleApart)
- scenario: A journal coalesces a two-object absolute edit whose batches list their keys in different orders. On undo, the first inverse succeeds and the second throws. The rollback replays both forward writes because neither is shared by identity. If the second object had since been changed outside history, rollback overwrites that value even though its inverse never ran. The aligned-key path only replays the successful inverse's counterpart.
- evidence: read
- severity: medium
- size: function
- cause: unpaired rollback replays every distinct op in the opposite half
- confidence: sure

## A failed walk can restore the original depth while leaving selection changed
- where: packages/history/src/walk.ts:157 (walkOrReturn)
- scenario: Starting at depth two, goto(0) undoes the top entry, and restoring its selection throws after updating the selection. The return walk redoes the entry and its selection setter throws before restoring the original selection. Both stack moves completed so depth is back at two, but the failed goto leaves selection changed, skips restoring saved selection fields, and reports no step.
- evidence: read
- severity: low
- size: function
- cause: walk recovery and notification infer recovery from depth despite selection failures
- confidence: sure

## A failed replay can permanently consume a skip notification
- where: packages/history/src/restore.ts:105 (rebuilt)
- scenario: Restore in best-effort mode with onSkip counting degraded undo steps. Undo reaches an unresolved placeholder before an ordinary inverse throws. The callback already counted the skip even though the entry remains on the undo stack. A failed goto that walks all the way back similarly reports the skips from its abandoned outbound walk.
- evidence: read
- severity: low
- fix: packages/history/src/walk.ts, packages/history/src/entryOps.ts
- size: design
- cause: skip callbacks fire immediately before replay success is known
- confidence: sure

## Cancelling an outer journal can resurrect an edit the outer journal already undid
- where: packages/history/src/journal.ts:147 (createChildren)
- scenario: Start with x=0. The outer journal sets x=1, a child sets x=2 and suspends, the outer journal undoes its own x=1 entry and pushes a replacement x=3 from x=0. Cancelling the outer journal first undoes the replacement to x=0, then cancels the child to its captured x=1. The outer journal has no applied entries left to undo, so cancel closes with x=1 instead of x=0.
- evidence: read
- severity: medium
- size: design
- cause: child unwind positions use stack depths that lose the identity of replaced ancestors
- confidence: sure

## A replay-memory callback can make undo throw after the adapter changed
- where: packages/history/src/walk.ts:101 (stepBack)
- scenario: Coalesce two absolute edits with a ReplayMemory implementation whose pass throws on a failed transfer. Undo applies the base inverse successfully, then pass throws before walkTo moves the entry to redo. The adapter is already undone, but canUndo still returns true and canRedo remains false. Redo has the same ordering issue.
- evidence: read
- severity: medium
- size: function
- cause: memory transfer runs outside both operation rollback and stack movement
- confidence: sure

## A snapshot can advertise touched ids that disappear on restore
- where: packages/history/src/entryOps.ts:138 (coalesceEntry)
- scenario: A tool emits absolute writes under one key for a fixed set of targets, with different auxiliary ids in the middle of a coalescing run. The live entry retains those middle-only ids in touchedIds even after its forward half is replaced. After serialize and restore, the same entry derives touchedIds from its first and last halves and loses those ids. A history consumer filtering by touched id gets different results across reload.
- evidence: read
- severity: low
- size: design
- cause: live history accumulates ids that the wire format cannot reconstruct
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

<!-- done: 8 findings, files read: 19 -->
