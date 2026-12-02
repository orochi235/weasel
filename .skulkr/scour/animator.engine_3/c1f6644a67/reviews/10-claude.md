# animator.engine_3 findings

## A rows hold released without committing leaves its share in the row's folded delta while another hold stays on the row
- where: packages/animator/src/engine/holdRows.ts:36 (startHoldRows, `letGo` / `leave`)
- scenario: a table row is held by `animator.hold({ target: table.target(r), value: {…} })` (a plain value, so its sources are `fixed`) and also by `animator.holdRows({ table, rows: [r] })` whose caller wrote `values`/`weights` and touched it. Call `rowsHold.release({ commit: false })`. `leaveHold` skips the commit branch, `store.part(layer, r)` drops the layer, but `count[r]` is still 1, so `part` returns before touching `delta`/`cover`. The store's `delta` for `r` still holds the mix that included the departed layer. `letGo` only marks the row and `leave` calls `rows.refill()`. `pass()` writes `committed + delta`, the stale delta. `flush` → `readTargetInto` → `heldAxes` refolds only when the committed value differs from `store.at`, and with `commit: false` it doesn't. `store.frame()` refolds only rows in `asked`, which a fixed hold never joins. So the row keeps showing the released layer's contribution until something touches the remaining hold or moves the committed value. Expected: the row shows only the remaining hold. `openHold`'s `leave` avoids this with `ctx.touch(state, true)`, which refolds. The same thing happens on the constructor's error path (`leave(false)`). With `commit: true` it also happens when the leaving layer weighed against holds that already covered the row outright and its own value equaled the committed one, because then `settle` returns 0 and the committed value never moves.
- evidence: read (holdStore.ts `part` returns early at `--store.count[row]! > 0`; target.ts `heldAxes` refolds only on a changed committed value; targetTable.ts `pass` uses `h.delta` as is)
- severity: medium
- fix: packages/animator/src/engine/holdRows.ts
- size: line
- cause: no refold of a row still held after its layer parts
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
