## Committing sibling journals can leave their enclosing journal's undo stack in reverse write order
- where: packages/history/src/journal.ts:80 (commitJournalsWithin)
- scenario: Inside an outer journal, a child swaps a setting from 0 to 1 and suspends. A second child swaps it from 1 to 2 and remains active. Call commitJournalsWithin on the outer journal. The helper commits the second child first and the first child last. The outer journal stays open with value 2, but its next undo applies the first child's inverse and jumps to 0 while still listing the second child's edit as applied. Undo should take the value from 2 to 1.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts
- size: function
- cause: child lifecycle order used as history entry order
- confidence: sure

## Saving an open journal can stamp its entry with the autosave time
- where: packages/history/src/history.ts:273 (serialize)
- scenario: Make the last edit in an active journal at time 10, leave it open, and autosave at time 40 without any intervening writes. The fast path creates its save step without an edit timestamp, so projectCommits stamps it at 40. After restore, depthAt(20) excludes the journal entry even though serialize documents that it is stamped with the time of its last edit.
- evidence: read
- severity: low
- fix: packages/history/src/journal.ts
- size: design
- cause: pending commit lacks the time of its last edit
- confidence: sure

## Canceling a large coalesced edit can throw after it has rolled back and closed
- where: packages/history/src/cancelSteps.ts:19 (cancelSteps)
- scenario: Record an already-applied bulk edit in a journal with an explicit coalesceKey, then record a smaller follow-up with the same key. The first recorded batch can be a movement of a selection large enough to exceed the engine's call-argument limit, as anticipated by moveNodes.ts. Cancel replays both writes and closes the journal, then tries to append that first batch to the existing report group using a spread into push. The call throws and the journal's listeners miss the cancellation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bulk report grouped through variadic push
- confidence: sure

## A bulk mutation followed by a no-op can change the document without recording an undo entry
- where: packages/history/src/entryOps.ts:69 (recordedOps)
- scenario: Submit a scene batch containing an outer op that moves a selection large enough to exceed the engine's call-argument limit, followed by a pose write that reports no-op. The scene's outerOps.ts wrapper exposes the per-node writes through caused(). History applies the batch, then the partial-movement arm spreads all of the first op's writes into push and throws before the recorder can publish the entry. The all-changed arm uses flatMap and can record the same bulk mutation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: variadic push in partial-movement recording
- confidence: sure

## Files read

packages/history/src/branchReachability.ts
packages/history/src/cancelSteps.ts
packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/heldSkips.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalEntries.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/projectCommits.ts
packages/history/src/recording.ts

<!-- done: 4 findings, files read: 15 -->
