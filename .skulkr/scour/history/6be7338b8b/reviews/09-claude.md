# Findings: history

## A restored entry stops sharing the ops its two halves shared in the middle, so a failed step replays relative ops twice and `unresolved` lists them twice
- where: packages/history/src/restore.ts:166 (sharedHalf)
- scenario: a journal session holds a coalesced entry X (keyed, `forwardOps` [X2] / `baseOps` [X1]), then two plain entries M and N, then another coalesced entry Y. On commit, `appliedHalves` gives the parent entry `forwardOps` [X2, M, N, Y2] and `baseOps` [X1, M, N, Y1]. M and N are the same objects in both halves, and the halves don't pair op for op (two ops have no key), so a failed step goes through `settleApart`. Serialize and restore that history: `sharedHalf` shares only a matching prefix and suffix (both empty here, since X1≠X2 and Y1≠Y2), so M and N get rebuilt as separate objects in `baseOps`. Now undo, with the inverse of M throwing after the inverses of Y1 and N ran. `settleApart` treats N′ as an op only `baseOps` holds, so it inverts it (re-applying N). Then it replays every forward op missing from `baseOps`' set, which now includes M and N. Result: N is applied twice and M once more, though M was never undone. Before the restore the same failure lands exactly, applying N once and leaving M alone. Separately, an unrebuildable M or N shows up twice in `HistoryRestoreReport.unresolved`, though its doc says "an op the two halves share once".
- evidence: read (traced `settleApart` both with the ops shared by identity and with them rebuilt)
- severity: low
- fix: packages/history/src/restore.ts
- size: function
- cause: sharing between the halves rebuilt only for the prefix and suffix, not for runs in the middle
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

<!-- done: 1 findings, files read: 18 -->
