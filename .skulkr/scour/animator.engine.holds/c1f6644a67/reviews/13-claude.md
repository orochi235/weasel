## holdRows lets go of a row without refolding it, so a row still held by another fixed hold keeps showing the departed layer's share
- where: packages/animator/src/engine/holdRows.ts:37 (letGo)
- scenario: table row r, committed 0. `animator.hold({ target: table.target(r), value: [10] })` (plain value and weight, so fixed) and `animator.holdRows({ table, rows: [r] })` (values start at committed 0, weight 1). The store folds r to delta (10 + 0) / 2 = 5; the row shows 5. `release()` the rows hold: `leaveHold` refolds and settles *before* parting (rest.total = 1, own − c = 0, so `absorb` leaves committed at 0), then `store.part` sees count 1 and returns without touching `delta[r]`. `letGo` only `rows.mark(row)`s; `leave` calls `rows.refill()`, whose `pass` writes committed + stale delta, and `flush` → `readTargetInto` → `heldAxes` refolds only when the committed value differs from `store.at`, which it does not. Nothing asks a fixed hold on a frame (`frame()` walks `asked` only), so the row stays at 5 instead of the remaining hold's 10 until something touches it. `openHold`'s `leave` avoids this with `ctx.touch(state, true)` after `leaveHold`; `letGo` has no equivalent. Same on a row let go through its target's `parts` (target `stop`).
- severity: medium
- fix: packages/animator/src/engine/holdRows.ts
- size: line
- cause: no refold after parting a still-held row
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 1 findings, files read: 7 -->
