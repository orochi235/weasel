## Journal commit can close the journal and lose its undo entry if the clock throws
- where: packages/history/src/journal.ts:354 (commit)
- scenario: Supply a clock that reads successfully during the journal's edit, then throws on the commit. The commit marks the journal closed and releases its entries before the parent recorder reads the clock. The edited value stays in the document but the parent has no undo entry for it and the journal can no longer be cancelled or retried.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/recording.ts
- size: design
- cause: journal teardown precedes fallible parent entry preparation
- confidence: sure

## A recordEntry observer can serialize a duplicate entry while a journal is suspended
- where: packages/history/src/recording.ts:130 (recordRan)
- scenario: Edit in a journal and suspend it, then apply an independent named op outside the history and call recordEntry. Serialize from the resulting push observer. The write is already logged but nameEntry has not run, so interleavedSave keeps the new entry in its starting stack and projects the same write again above the journal. A save immediately after recordEntry returns associates the write and avoids the duplicate.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: function
- cause: write named after synchronous publication
- confidence: sure

## Saving interleaved journal edits can break timestamp seeking with a monotonic clock
- where: packages/history/src/projectCommits.ts:50 (projectCommits)
- scenario: Make a named edit in a journal, suspend it, then push an independent named edit to the base at time 20. Save at time 30 and restore. The projected journal entry is stamped 30 and the base entry retains 20 immediately above it. The restored time sequence decreases even though now never did, so depthAt can seek across an entry whose timestamp is later than the requested time.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts
- size: design
- cause: projection mixes save-time stamps with original stamps
- confidence: sure

## An interleaved journal commit publishes a forward edit without its recorded undo
- where: packages/history/src/journal.ts:353 (commit)
- scenario: In an outer journal set X from 0 to 1. Open a child, set independent Y from 0 to 1, and suspend the child. Undo X in the outer journal, then resume and commit the child and commit the outer journal. The outer commit records X forward, Y forward, and X backward in write order. Its parent push's applied list omits X backward because changedIn only collects forward ops. Replaying that list on a copy gives X=1, Y=1 instead of X=0, Y=1.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts, packages/history/src/writeOrder.ts
- size: design
- cause: forward-op identity filter loses logged backward writes
- confidence: sure

## Cancelling an outer journal reports committed child writes under the wrong entry IDs
- where: packages/history/src/journal.ts:143 (cancelSteps)
- scenario: Push edit A into the outer journal as entry 1. Open a child, push edit B as its entry 1, and commit it into the outer journal as entry 2. Cancel the outer journal. The outer observer receives B's inverse under the child's entry 1 and then A's inverse under the outer entry 1. It should see entry 2 for B, matching the push it previously observed.
- evidence: read
- severity: medium
- size: function
- cause: cancel maps write scope to its enclosing observer without mapping the entry
- confidence: sure

## Committing child journals can resume a writer beneath a suspended parent
- where: packages/history/src/journal.ts:78 (commitJournalsWithin)
- scenario: Suspend a nested journal, suspend its outer journal, and open another journal on the base. Call commitJournalsWithin on the suspended outer journal. The helper resumes the child through the private inner history. A child subscriber that records an edit on reactivation can now write while the base's other journal is active. Calling the public outer resumeJournal would reject the suspended parent before the child became active.
- evidence: read
- severity: medium
- size: function
- cause: helper bypasses the parent journal's active-state guard
- confidence: sure

## Files read

packages/history/src/branchReachability.ts
packages/history/src/createSwapOp.ts
packages/history/src/entryOps.ts
packages/history/src/forks.ts
packages/history/src/heldSkips.ts
packages/history/src/history.ts
packages/history/src/historyTypes.ts
packages/history/src/index.ts
packages/history/src/journal.ts
packages/history/src/journalSlot.ts
packages/history/src/op.ts
packages/history/src/projectCommits.ts
packages/history/src/recording.ts

<!-- done: 6 findings, files read: 13 -->
