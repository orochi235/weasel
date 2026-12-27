## A save inside a recordEntry observer records the new edit twice
- where: packages/history/src/recording.ts:130 (recordRan)
- scenario: Suspend a journal after an edit, then make an external edit and record it on the base history with ordinary recordEntry. Serialize from the push observer. The new entry is already on the undo stack but its log write is still unnamed. The interleaved save retains the entry below the journal and adds a synthetic entry for the same write above it. The snapshot should contain the base edit once, above the journal edit.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: function
- cause: write named after synchronous publication
- confidence: sure

## A save inside a journal commit observer loses the committed entry's placement and identity
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Edit in journal A, suspend it, edit in journal B, and commit B while A is still suspended. Serialize from the base history's push observer. B is already on the undo stack and gone from pending journals, but its scope has no committedAs yet. The save keeps B's entry below A and also saves B's logged edit above A, while a save after commit returns records B only once.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts, packages/history/src/history.ts
- size: function
- cause: commit scope linked after synchronous publication
- confidence: sure

## Journal commit can omit a coalesced field's net change from the parent step
- where: packages/history/src/journal.ts:353 (commit)
- scenario: In a journal with a coalescing window, apply keyed absolute setters for x and y from (0,0) to (1,1), then submit a second batch with fresh ops for (1,2). Its x setter reports a no-op and remains in the recorded batch. The parent push reports only y in applied because the latest x op never changed anything by identity. A parent observer replaying applied on its pre-journal copy gets (0,2) instead of (1,2).
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts, packages/history/src/entryOps.ts
- size: design
- cause: net edits inferred from forward op identity
- confidence: sure

## A journal commit can close and lose its entries before the parent records them
- where: packages/history/src/journal.ts:355 (commit)
- scenario: Use a caller-supplied now function and let it throw on the commit after the journal has applied an edit. The journal closes, releases its entries, and cannot be resumed or canceled. The edit remains on the adapter with no parent undo entry. The clock needs to be read before closing the journal or the failed commit needs to leave its entries available.
- evidence: read
- severity: medium
- fix: packages/history/src/recording.ts, packages/history/src/history.ts
- size: function
- cause: journal released before fallible parent recording
- confidence: sure

## A save orders sibling journals by opening time even when they wrote in the opposite order
- where: packages/history/src/history.ts:263 (serialize)
- scenario: Open A and suspend it before editing. Open B, set a field from 0 to 1, and suspend B. Resume A and set that field from 1 to 2. Save while both are open. Without a base write, serialize projects A then B because that is their opening order. After reload at 2, the first undo inverts B and jumps to 0. It should invert A and return to 1.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts, packages/history/src/journalSlot.ts
- size: design
- cause: write-order detection ignores interleaving among pending journals
- confidence: sure

## A saved suspended journal can coalesce with an entry its live commit would leave separate
- where: packages/history/src/projectCommits.ts:53 (projectCommits)
- scenario: Open a journal and suspend it before editing. Record a keyed base edit, resume the journal, and record a second edit with the same entry key. A save folds the two into one entry because the base anchor is still open. A live commit seals that anchor in the slot's close callback and records a separate entry. Reloading the save removes the intermediate undo stop even though the base edit ran before any journal edit.
- evidence: read
- severity: medium
- fix: packages/history/src/journalSlot.ts, packages/history/src/journal.ts
- size: function
- cause: projected commit omits the suspended journal's close-time seal
- confidence: sure

## The interleaved save drops reachable branches nested under preserved branches
- where: packages/history/src/history.ts:262 (serialize)
- scenario: In branching history, build a kept branch B from A and a kept branch C from B, then stand at A. Make an edit in a journal, suspend it, and push a base edit. The interleaved save keeps B because A remains below the journal, but drops C because B is absent from the base undo stack. Reloading and switching to B should still let the user select C.
- evidence: read
- severity: medium
- fix: packages/history/src/saveOrder.ts, packages/history/src/branchReachability.ts
- size: function
- cause: interleaved projection filters branch roots by stack membership instead of transitive reachability
- confidence: sure

## A closed journal handle retains the parent entry it committed
- where: packages/history/src/journal.ts:361 (commit)
- scenario: Hold a journal handle for post-close reads, commit a large edit, and let a later base push evict the committed entry under a finite historyLimit. The handle still retains its write scope, whose committedAs strongly points to the evicted entry and both op halves. Repeating this with retained handles defeats the retention cap for their edits.
- evidence: read
- severity: medium
- fix: packages/history/src/writeLog.ts
- size: design
- cause: committed entry stored on a scope retained by the closed handle
- confidence: sure

## A save loses a nested journal's entry key
- where: packages/history/src/history.ts:325 (_createHistoryInternal pendingOps)
- scenario: Record a base edit under entry key K. Open an empty outer journal, open a child inside it, and record a child edit under K. Save with both journals open. The pending child contributes its halves but loses K, so the saved outer commit starts a second undo entry. Committing the child and then the outer journal without saving carries K through both and folds the edit into the base entry.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: line
- cause: pending child mapped to halves without its coalesce key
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

<!-- done: 9 findings, files read: 13 -->
