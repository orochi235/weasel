## A journal's `cancel` rewinds to a child's depth only downward, so a child whose enclosing journal undid beneath it is unwound out of order
- where: packages/history/src/history.ts:179 (`rewind` in JOURNAL_ACCESS), used by packages/history/src/journal.ts:241 (`cancel`)
- scenario: outer journal J `applyOps` x: 0→1 (J depth 1). `J.beginJournal` C, `C.applyOps` x: 1→2, `C.suspend()`. `J.undo()` — allowed, since the inner history only refuses while C is *active* — writes x = 0 (the 0→1 op's inverse) while C's x = 2 is still on the adapter beneath nothing. `J.cancel()`: `latestFirst` gives C at depth 1; `rewind(1)` does nothing because the inner depth is 0, not deeper; C's cancel inverts its op and writes x = 1; `inner.goto(0)` has nothing left to undo. J ends with x = 1, though cancel promises the state J opened at (x = 0). Walking the inner history *to* the noted depth, both ways (redo the 0→1 entry, which is still on the redo stack), before cancelling C would give C's inverse the state it expects, then `goto(0)` lands x = 0. A variant of the same cause: after `J.undo()`, J makes a new edit B (depth back to 1, the old entry gone); `rewind(1)` again does nothing, so C's ops are inverted on top of B, out of order. This is a different case from the interleaved suspended siblings `docs/unruled.md` leaves open: one child, with the enclosing journal itself stepping beneath it.
- evidence: read
- severity: medium
- fix: packages/history/src/history.ts, packages/history/src/journal.ts
- size: function
- cause: rewind by depth goes down only; depth is not the entry identity
- confidence: likely

## `resumeJournal` on an unrelated history resumes a nested journal instead of refusing it
- where: packages/history/src/journal.ts:38 (`_resumedByOwnerInternal`)
- scenario: journal J is open on history H1, and C is opened inside J and suspended. `H2.resumeJournal(C)`, where H2 is any other history: `owner` (J's inner history) is not H2, `ENCLOSING.get(C)` is J and J is active, so `owner.resumeJournal(C)` resumes C. A journal opened directly on H1 and resumed through H2 throws "opened on another history"; the nested one should be refused the same way. The check never asks whether `by` is the history the enclosing journal hangs from.
- evidence: read
- severity: low
- size: line
- cause: owner chain not checked against `by`
- confidence: likely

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
packages/history/src/serialized.ts
packages/history/src/snapshotShape.ts
packages/history/src/stackTime.ts
packages/history/src/stackView.ts
packages/history/src/textOf.ts
packages/history/src/versionClock.ts
packages/history/src/walk.ts

<!-- done: 2 findings, files read: 18 -->
