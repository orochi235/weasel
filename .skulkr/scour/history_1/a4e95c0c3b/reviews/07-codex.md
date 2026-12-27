## Discard makes an explicitly retired redo branch current again
- where: packages/history/src/history.ts:110 (retentionActions.dropRedo)
- scenario: Enable branching, push A, undo A, begin a session, call dropRedo(), then discard the session. dropRedo moves A to a kept branch without evicting it. Session drop tracking sees only evictions, so discard restores A to the redo stack and removes its kept branch. The explicit retirement should survive discard, leaving A available only through switchBranch.
- evidence: read
- severity: medium
- fix: packages/history/src/session.ts
- size: design
- cause: explicit retirement tracked only through eviction
- confidence: sure

## A failed session open modifies the write log before a session exists
- where: packages/history/src/history.ts:289 (beginSession)
- scenario: Suspend a journal that has written an edit, then call beginSession with a selection getter that throws. openSessionScope has already marked the journal's writes as predating the session and installed base.recording. No session handle is assigned, so no end or discard clears those changes. A later journal commit while another journal is still open can transfer its new writes into the abandoned session scope. A failed open should leave the existing journals and write log alone.
- evidence: read
- severity: low
- fix: packages/history/src/session.ts
- size: line
- cause: session scope installed before fallible selection capture
- confidence: sure

## Cancel rebuilds inverses after the journal has already closed
- where: packages/history/src/cancelSteps.ts:16 (cancelSteps)
- scenario: Use an op whose inverse factory validates that its edit is still present before building the undo. Cancel builds and applies the inverse successfully, removing the edit. It then closes the journal and calls steppedOps, which calls the same inverse factory against the now-rewound document. Cancel throws after closing and skips the version bump and cancel notification. It should report the inverse that actually ran.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts, packages/history/src/journal.ts
- size: design
- cause: cancellation notifications reconstruct executed ops
- confidence: sure

## An open journal's saved timestamp advances on every save without an edit
- where: packages/history/src/projectCommits.ts:57 (projectCommits)
- scenario: Edit in a journal at time 10, leave it open over a base history that has made no intervening writes, then save at 20 and again at 30. History.serialize supplies no timestamp for the pending commit on this path, so the two snapshots stamp the same edit at 20 and 30. Restoring them then answers depthAt(25) differently. The serialize contract stamps the journal entry with the time of its last edit.
- evidence: read
- severity: low
- fix: packages/history/src/history.ts, packages/history/src/journal.ts
- size: design
- cause: projection uses save time for pending commits without an explicit timestamp
- confidence: sure

## Reusing a journal options object changes the live commit label but leaves the saved label
- where: packages/history/src/journal.ts:305 (createJournalInternal.commit)
- scenario: Open an edited journal with an options object labeled A, then reuse the object by changing its label to B. Serialize while the journal is open, then call commit() without an override. The snapshot holds A from the captured Parts label, but the live stack holds B from the options object. Both should use the label the journal opened with.
- evidence: read
- severity: low
- fix:
- size: line
- cause: commit reads the options object again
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

<!-- done: 5 findings, files read: 15 -->
