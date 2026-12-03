## A rows hold released without commit leaves its share in the row's folded delta while another hold stays on the row
- where: packages/animator/src/engine/holdRows.ts:38 (startHoldRows, letGo)
- scenario: rows of a table are held by two fixed holds (two `holdRows` handles, or a `holdRows` plus a plain-value `hold` on `table.target(row)`). `release({ commit: false })` on one of them: `letGo` → `leaveHold(..., commit=false)` skips `refold`, then `store.part` leaves `count[row] > 0`, so `store.delta`/`cover` for that row are not zeroed and still include the departed layer's values. Nothing refolds the row afterwards: `rows.refill()` → `pass` adds `holds.delta` straight onto `committed` (targetTable.ts:103), and the marked row's read-apart goes through `heldAxes` (target.ts:279), which refolds only when the committed value differs from `store.at`, and with `commit: false` it does not. Neither hold is in a layer's `asked` set, so `store.frame()` never refolds it either. The row goes on showing the released hold's value until the other hold is touched or the committed value moves; it should show only the remaining hold. `openHold`'s `leave` avoids this with `ctx.touch(state, true)`; `letGo` has no counterpart.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/holdRows.ts
- size: line
- cause: no refold after part when other holds remain
- confidence: likely

## openHold leaves the hold on its target when its first fold throws
- where: packages/animator/src/engine/holds.ts:182 (openHold)
- scenario: `enterHold` has attached the target, raised `s.held` and joined the layer; then `ctx.touch(state, true)` refolds, which reads the committed value through `committedInto` → `s.get()` / `s.write` / `axes.write` (and, for an `openHold` caller without `onError`, the hold's own `value`/`weight`). If that throws, `openHold` throws before `state.parts.add(stop)` and before returning `leave`, so nothing can ever take the hold off: `s.held` stays above 0, the target stays attached to this animator, and `ctx.targets.holding` keeps counting the store. In `startHold` the cancel-key interrupt has already run, so the call fails and the target stays frozen under a hold no handle owns. The join should be undone, for example in a try/catch around the touch that calls `leaveHold(..., false)`.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: function
- cause: no unwind after enterHold
- confidence: likely

## A rows hold's construction failure leaks the hold when the failure comes after the rows were entered
- where: packages/animator/src/engine/holdRows.ts:75 (startHoldRows)
- scenario: the try/catch covers only the entering loop. The `touch()` at line 77 refolds every held row through the table's `read` and runs `rows.refill()` (a full pass plus a read-apart of each marked row through user `get`/`write`). If that throws, every row stays held in `layer` with its `parts` entries registered, `seed` never registers, and no handle is returned, so `release` is unreachable. The rows show the hold until each row's target is stopped. It should unwind with `leave(false)`, as the catch above does.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holdRows.ts
- size: line
- cause: try covers only the entering loop
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 3 findings, files read: 7 -->
