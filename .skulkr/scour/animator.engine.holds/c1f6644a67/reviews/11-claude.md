## A hold released past a throwing setter leaves the target's other holds folded with the released hold's share
- where: packages/animator/src/engine/holds.ts:186 (openHold, `leave`)
- scenario: a target carries two holds (say a fixed `animator.hold` and a timeline track's hold), and its setter throws as one of them is released with `commit: true`. `leaveHold` takes the hold out of the store in its `finally` (`store.part`), but `part` only zeroes the row's `delta`/`cover` when its count drops to 0; with another hold left it leaves `delta` as last folded, still including the released hold's share. `leaveHold`'s contract is "the caller shows what is left", and `leave` calls `ctx.touch(state, true)` only after `leaveHold` returns, so the throw skips the refold. Where every remaining hold is `fixed`, `holdStore.frame()` never asks that row again, so the target keeps showing the released hold's weight until something else touches it. It should refold whatever happens, as `holdRows.ts`'s `leave` does in a `finally` (`rows.refill(); ctx.wake()`).
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: refold not in a finally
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
