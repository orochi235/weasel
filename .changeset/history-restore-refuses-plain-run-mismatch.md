---
'@weasel-js/history': major
---

`History.restore` refuses a snapshot whose run without `pairs` holds different ops in its two halves

A run saved without `pairs` says its halves are the same ops, so a strict restore now throws `HistoryRestoreError` when they differ in `name` or `args`, and a best-effort one answers `restored: false`, rather than dropping the base op unread. What an op's `state` holds is not compared. A migration that rewrites a base op of such a run has to give the run `pairs` (each forward op's index into the base slice) or rewrite the forward op to match:

```ts
run.pairs = Array.from({ length: run.forward }, (_, i) => i);
```

<!-- entry: breaking data fix -->
