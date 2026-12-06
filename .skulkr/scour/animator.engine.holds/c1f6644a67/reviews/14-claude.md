# Findings: animator.engine_3

## holdRows release({ commit: false }) leaves the departed layer showing on a row another hold still holds
- where: packages/animator/src/engine/holdRows.ts:36 (letGo / leave)
- scenario: two holds on one table row (two `holdRows` layers over overlapping rows, or `holdRows` plus `animator.hold` on that row's target, all fixed). Release one with `{ commit: false }`. `leaveHold` skips the commit, `store.part` keeps `store.count[row] > 0` and so leaves `store.delta[row]` as folded with both layers. `rows.mark(row)` + `rows.refill()` then show `committed + delta`: the pass uses `delta` as is, and the flush's `heldAxes` refolds only when the committed value moved, which it did not. Fixed holds are never re-settled by `frame()`, so the released layer's value keeps showing until something touches the row. `openHold`'s leave avoids this by calling `ctx.touch(state, true)`, which refolds.
- evidence: read (holdStore.ts part/frame, targetTable.ts pass/flush, target.ts heldAxes)
- severity: medium
- size: line
- cause: no refold of rows still held after a layer parts
- confidence: likely

## A throwing setter on the last hold's committing release leaves `s.beside` set on a target with no holds
- where: packages/animator/src/engine/holds.ts:113 (leaveHold)
- scenario: a target holds an offset beside its hold (an animation canceled under the hold). The last hold is released with a commit and the target's `set` throws inside `absorb`. The inner `finally` takes the hold off (`held` drops to 0, `holds = null`), but the throw skips the `if (s.held === 0)` block, so `s.beside` stays non-null with no hold in front of it. From then on `refusal` (handoff/eligible.ts:21) refuses every compositor run on the target ("a hold or a stopped animation still shows"), and `keep` adds later offsets straight to the committed value while the stale `beside` keeps showing on top. Nothing clears it until a later tween or spring's `commitOver`. The function's own comment says a throwing setter "still takes the hold off the target"; the beside hand-off belongs inside that guarantee.
- evidence: read
- severity: low
- size: line
- cause: beside hand-off sits after the inner try, so it is skipped on a throw
- confidence: likely

## Releasing a hold under others weighing just under 1 multiplies the committed shift by 1 / (1 - rest), with a cliff at 1e-9
- where: packages/animator/src/engine/holds.ts:63 (settle)
- scenario: hold A has weight 0.999 (for example a function weight easing toward or away from 1) and hold B has weight 1, B at 10 and A at 0, committed 0. Releasing B with a commit sets the committed value to `(all.delta - rest.delta) / (1 - 0.999)`, about 5000, so the view stays at 5. When A then fades its weight toward 0, or is released with `{ commit: false }`, the target slides to about 5000. At `rest.total = 1 - 2e-9` the factor is about 5e8. One step past `1 - 1e-9` the other branch commits B's own value (10) instead. So two nearly equal weights give committed values that are orders of magnitude apart, and precision is lost far from the origin.
- evidence: read (worked through the fold formulas)
- severity: low
- size: function
- cause: the division by `1 - rest.total` has no bound short of the 1e-9 switch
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
