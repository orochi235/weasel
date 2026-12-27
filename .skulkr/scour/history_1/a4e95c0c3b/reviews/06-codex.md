## Saving a journal without interleaved writes timestamps its edits at save time
- where: packages/history/src/projectCommits.ts:57 (projectCommits)
- scenario: Make a journal edit at t=10, leave it open, and save at t=100. With no intervening write, serialize supplies no step timestamp. The saved entry is stamped 100, so seeking the restored history to t=10 misses the edit. Repeated saves can move the timestamp again. The public serialize contract puts the journal entry at its last edit, constrained by its neighbors.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/journal.ts, packages/history/src/writeLog.ts, packages/history/src/saveOrder.ts
- size: design
- cause: projection loses edit timestamps
- confidence: sure

## A selection listener can cancel the same journal twice and undo its edits twice
- where: packages/history/src/journal.ts:332 (cancel)
- scenario: Open a journal with selection A, apply an increment with a decrement inverse, and select B. Have the selection setter notify a listener that calls cancel once when A returns. The first cancel has applied the decrement but has yet to remove its write or mark the journal closed. The second cancel takes back the same write, leaving the counter one below its opening value. Reentrant cancellation should leave the first cancellation in charge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: journal stays writable during take-back
- confidence: sure

## Committing nested scene journals bypasses the scene batch guard
- where: packages/history/src/journal.ts:82 (commitJournalsWithin)
- scenario: Open an outer scene journal and an edited inner scene journal. Inside a scene batch, pass the wrapped outer journal to commitJournalsWithin. The helper unwraps the handle and commits the raw child. Calling the child's own commit on its scene handle in that batch would throw via refuseInBatch. The helper changes the target for the open batch and closes the child despite that guard.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: nested commit invokes raw lifecycle methods
- confidence: sure

## A nested commit can throw for a sibling already closed by a commit listener
- where: packages/history/src/journal.ts:80 (commitJournalsWithin)
- scenario: Outer has suspended child A and active edited child B. Register an outer push observer that calls commitJournalsWithin(outer) once. Call the helper on outer. B commits and the observer resumes and commits A. The original loop then treats A as suspended and throws while trying to resume its closed handle, although every child committed successfully.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: iteration uses a stale snapshot of open children
- confidence: sure

## Session discard restores a redo future the host explicitly dropped
- where: packages/history/src/history.ts:112 (retentionActions.dropRedo)
- scenario: Enable branching, push A and B, undo B, and begin a session. Call dropRedo, which sets B aside as a kept branch. Apply an edit and discard the session. B returns as the current redo even though the session contract says host-dropped redo stays dropped. The same sequence without branching keeps redo empty.
- evidence: read
- severity: medium
- fix: packages/history/src/session.ts
- size: design
- cause: host-drop tracking sees only evictions
- confidence: sure

## A suspended journal defeats the base history's retention cap
- where: packages/history/src/history.ts:202 (currentWrites)
- scenario: Set historyLimit to 20, make one journal edit, suspend it, and continue editing the document through the parent. Each parent push is logged behind that journal write. Eviction removes the entry from the stack, but the shared log still holds the op payload and its entry. The parent retains every edit for as long as the journal stays suspended, even when no session can discard the parent edits.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts, packages/history/src/saveOrder.ts, packages/history/src/recording.ts
- size: design
- cause: eviction does not bound the base write log
- confidence: sure

## The default commit label can differ from the label saved for the same journal
- where: packages/history/src/journal.ts:305 (commit)
- scenario: Pass a reusable options object with label A to beginJournal, make an edit, then set the object's label to B for the next journal. Serializing the open journal still saves A, while committing it with no label records B. The options contract gives the journal the label it was opened with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: commit rereads the caller's mutable options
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

<!-- done: 7 findings, files read: 15 -->
