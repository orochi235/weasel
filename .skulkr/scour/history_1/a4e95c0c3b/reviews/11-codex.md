## Saving an uninterrupted open journal stamps its entry at save time
- where: packages/history/src/history.ts:273 (serialize)
- scenario: Apply a named edit in a journal at time 10 and serialize the parent at time 100 without intervening writes. The projected entry has timestamp 100 because the ordinary path supplies no edit time. After restoring, seeking to time 50 with depthAt lands before the edit, although the edit was already applied at 10.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts, packages/history/src/projectCommits.ts
- size: design
- cause: ordinary projection omits the journal's edit timestamp
- confidence: sure

## Committing nested scene journals bypasses the scene's batch guard
- where: packages/history/src/journal.ts:75 (commitJournalsWithin)
- scenario: Open a scene journal and an active child with recorded edits, then call commitJournalsWithin on the outer handle inside scene.batch. A direct child.commit() through the scene handle would throw under refuseInBatch. The helper unwraps the handles and commits the active child through the raw engine, transferring its entries during the batch.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: recursive lifecycle calls bypass wrapper methods
- confidence: sure

## Updating a reused options object changes a journal's default commit label
- where: packages/history/src/journal.ts:305 (commit)
- scenario: Open a journal using an options object with label "Typing", apply an edit, and reuse the mutable options object for another editor action by changing its label to "Resize". Serializing the first journal still labels its entry "Typing", but commit() labels it "Resize", even though its documented default is the label it was opened with.
- evidence: read
- severity: low
- fix: packages/history/src/journal.ts
- size: line
- cause: commit reads options live while projection captures the opening label
- confidence: sure

## Undoing a folded entry leaves its canceled writes pinned in a journal
- where: packages/history/src/recording.ts:145 (recordRan)
- scenario: In a long-lived journal, record two already-applied edits under the same explicit coalesceKey, undo the folded entry, and repeat. Each fold stores its writes separately. Undo compares the entry's combined batch with the last partial write and appends an inverse record instead of dropping the canceled suffix. The next edit drops the old redo entry, but the log retains its ops and snapshots, growing with each cycle while the journal stays open.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: function
- cause: keyed folds log separate batches that undo cannot match as one entry
- confidence: sure

## A cancel report can include an inverse that reported a no-op
- where: packages/history/src/cancelSteps.ts:16 (cancelSteps)
- scenario: Coalesce two batches in a journal, each with two absolute ops sharing a key and indistinguishable by name and touched IDs. When cancel runs, one base inverse changes a value and the other reports a no-op, for example a guarded inverse whose target is no longer present. The run's pairing is marked repeated. movedRun keeps both base ops conservatively, and cancelSteps turns both into reported applied ops. The observer should receive only the inverse that actually changed something, as it would on an ordinary undo.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: function
- cause: cancel reconstructs applied ops from the replay run instead of using the execution trace
- confidence: sure

## A failed session open leaves the history logging into an orphan session scope
- where: packages/history/src/history.ts:293 (beginSession)
- scenario: Keep two journals suspended and try to open a session when the host's selection reader throws. openSessionScope installs base.recording before reading the selection. beginSession throws without clearing it. After selection recovers, resume one journal, make another edit, and commit it while the other remains suspended. closeScope routes the new write into the failed session's scope, so settled log cleanup treats it as an open-scope write even though no session handle exists to close that scope.
- evidence: read
- severity: low
- fix: packages/history/src/session.ts
- size: function
- cause: session scope installation precedes fallible initialization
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

<!-- done: 6 findings, files read: 15 -->
