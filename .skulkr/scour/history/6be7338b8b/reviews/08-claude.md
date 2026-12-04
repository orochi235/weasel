# Findings: history

## A restored entry duplicates every op its two halves share in the middle, so a failed step replays it twice
- where: packages/history/src/restore.ts:166 (sharedHalf)
- scenario: a journal session made of typing run 1 (coalesced, base `b` → forward `f`), a plain op `x` (say an insert), then typing run 2 (coalesced, `c` → `g`) commits to an entry with forward `[f, x, g]` and base `[b, x, c]`, where `x` is one object in both halves. Serialize and restore it. `sharedHalf` shares only the common head and tail. Here both are empty (`f`≠`b`, `g`≠`c`), so `x` is rebuilt twice as two distinct objects. Now undo it and have `b⁻¹` throw: `settleApart` (entryOps.ts) sees `x_base` as an op the far half lacks. It re-applies `x_base`, then replays every forward op not in the base half, `x_forward` included. The insert lands twice, or throws, which is only logged. Before the restore, `x` was shared and landed once. The report also lists an unrebuildable middle op twice, though `HistoryRestoreReport.unresolved` promises once per op the halves share.
- evidence: read
- severity: low
- fix: packages/history/src/restore.ts
- size: function
- cause: only the shared prefix and suffix are matched, not shared ops in between
- confidence: likely

## `restore` can lower `nextEntryId`, so entry ids already handed out get reused
- where: packages/history/src/history.ts:174 (restore → recorder.resumeIdsAt)
- scenario: a live history has issued ids up to 30 (`nextEntryId()` 31). It restores an older snapshot whose `nextEntryId` is 12. The next push takes id 12 again, then 13, and so on. `nextEntryId` is documented as a "stable monotonic counter" that callers use to tag fork points, and `HistoryEntry.id` as a stable monotonic id. A consumer keying data on entry ids, which `clear`/`restore` never report through `onEvict`, attaches stale data to the new entry 12. A suspended journal's `forkedAtEntryId` staleness check can also match a counter that went backward. Taking `max(current, snapshot's)` keeps ids unique and monotonic.
- evidence: read
- severity: low
- fix: packages/history/src/recording.ts
- size: line
- cause: resumeIdsAt overwrites the counter instead of only raising it
- confidence: sure

## A nested journal resumes through any history, but a top-level one only through its own
- where: packages/history/src/journal.ts:37 (_resumedByOwnerInternal)
- scenario: journal `J` is opened inside `E` on history `H1`. `historyH2.resumeJournal(J)`, with `H2` an unrelated history, routes to `J`'s owner and resumes it, because the only check is that an enclosing journal exists and is active. A top-level journal resumed through the wrong history throws ("opened on another history"), as ruled on 2026-11-24. So one question, "may this history resume that journal?", gets two answers depending on nesting.
- evidence: read
- severity: low
- fix: packages/history/src/journal.ts
- size: line
- cause: routing never checks that `by` is the root of the journal's owner chain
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
packages/history/src/serialized.ts
packages/history/src/snapshotShape.ts
packages/history/src/stackTime.ts
packages/history/src/stackView.ts
packages/history/src/textOf.ts
packages/history/src/versionClock.ts
packages/history/src/walk.ts

<!-- done: 3 findings, files read: 18 -->
