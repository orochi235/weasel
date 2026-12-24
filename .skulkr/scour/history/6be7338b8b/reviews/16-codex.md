## A failed batch can undo an operation that changed nothing

- where: packages/history/src/entryOps.ts:104 (applyAllOrNothing)
- scenario: A guarded rename returns false because the title already equals its target, then the next op throws before writing. Rollback calls the rename's inverse, which writes its captured previous title. The batch should preserve the title it found.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rollback tracks completed calls without tracking which mutated
- confidence: sure

## Failed journal redo can write fields it never reached

- where: packages/history/src/entryOps.ts:80 (settleApart)
- scenario: In a journal, coalesce two writes to x, then record an op that succeeds initially but throws on redo. Follow it with an ordinary y write from 0 to 4 and a coalesced y edit from 4 to 6. Commit and undo, returning y to 0. Redo fails just after the x write. Settlement inverts the base op of the later coalesced y edit, setting y to 4, even though redo never reached either y edit. The failed redo should leave y at 0.
- evidence: read
- severity: medium
- fix: packages/history/src/walk.ts, packages/history/src/journal.ts
- size: design
- cause: rollback replays unmatched ops from unreached parts of flattened journals
- confidence: sure

## Dropping redo can make parent cancellation unwind sibling journals in the wrong order

- where: packages/history/src/journal.ts:157 (createChildren)
- scenario: Nested journal A sets x from 0 to 1, edits y, undoes the y edit and suspends. Nested journal B sets x from 1 to 2 and suspends. Resume A, drop its redo for y, then suspend it again. Parent cancel now unwinds A before B because dropping redo counted as A's latest edit. B restores x to 1 after A restores x to 0. Since the last adapter write was B's, cancel should undo B first and end with x at 0.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: stack-only events update adapter edit order
- confidence: sure

## A throwing replay-memory transfer leaves the adapter ahead of both stacks

- where: packages/history/src/walk.ts:109 (stepBack)
- scenario: Two keyed edits coalesce. The undo op successfully restores the original value, then its replay-memory transfer throws. The entry is still on the undo stack, redo is unavailable, and no change is reported. The same problem occurs in reverse during redo. The engine should keep the stacks consistent with the applied state when a public replay-memory hook fails.
- evidence: read
- severity: medium
- fix: packages/history/src/op.ts
- size: function
- cause: fallible transfer runs after mutations and before moving the entry
- confidence: sure

## Undo and redo leave a completed move behind when selection restoration throws

- where: packages/history/src/history.ts:103 (undo, redo)
- scenario: An editor supplies a selection setter that throws when restoring a selection in a detached view. Undo applies the entry's inverse and moves it to redo before that setter throws. The call throws with the edit undone even though the documented step contract says the history stays where the call found it. A single-step move should have the same recovery behavior as goto.
- evidence: read
- severity: medium
- fix: packages/history/src/walk.ts
- size: function
- cause: undo and redo walk directly without the return path used by goto
- confidence: sure

## A replay can invoke onSkip in strict mode

- where: packages/history/src/restore.ts:120 (rebuilt)
- scenario: A caller supplies an onSkip callback alongside a rebuilder that reports a replay skip when a previously known target disappears. Restore with default strict recovery succeeds because the op rebuilt. A later undo calls the callback through RebuildContext.skipped even though RestoreOptions documents onSkip as best-effort only. The strict path should follow the stated callback contract.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: skip callback checks rollback state but omits recovery mode
- confidence: sure

## Serializing from onEvict can lose a branch that survives eviction

- where: packages/history/src/forks.ts:87 (evictFloor)
- scenario: With branching and historyLimit 1, apply named entries A and B, undo B, then apply C. This keeps B as a branch from A and evicts A from undo. If onEvict saves the history as A leaves, the snapshot has neither A on the stack nor A as its floor, so it drops B as unreachable. After the callback the floor advances to A, and undoing C still reaches B in memory. A save from the eviction notification should retain B too.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: eviction callback runs before the floor and branches reach their new state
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

<!-- done: 7 findings, files read: 19 -->
