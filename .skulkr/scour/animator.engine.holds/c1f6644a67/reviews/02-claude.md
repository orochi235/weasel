## A function `weight` that throws as `animator.hold` starts is deferred to the next frame, while a throwing `value` throws to the caller
- where: packages/animator/src/engine/holdAnimation.ts:23 (startHold)
- scenario: `animator.hold({ target, value: 5, weight: () => { throw new Error('x') } })`. `checkHold` calls `value()` directly, so a throwing `value` reaches the caller. `weight()` is first called inside `openHold`'s `ctx.touch(state, true)` → store `refold` → `ask`, where the wrapper in `openHold` (holds.ts:176) catches it and routes it to `onError` → `ctx.fail(id)`. So the call returns a live handle, the hold silently weighs 0, and the error only shows up at the next frame, which retires it. The ruling in docs/unruled.md (audit round thirty-three, 2026-11-17) says "A throw only at the call that starts it still goes to that caller". `value` follows that ruling and `weight` does not, so the same call answers it two different ways.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holdAnimation.ts, packages/animator/src/engine/holds.ts
- size: line
- cause: weight never read up front, unlike value in checkHold
- confidence: likely

## A table's pooled hold layers are never dropped, so peak per-row hold overlap is paid on every later fold and kept in memory
- where: packages/animator/src/engine/holdStore.ts:216 (createHoldStore `free`)
- scenario: a table of 10k rows × 3 axes, where at some moment 20 `animator.hold`s (or timeline track holds) overlap on one row. `free(row)` makes a new pooled layer each time every existing one already holds that row, and each layer allocates `cap * axes` values plus weights and `has`. When the holds leave, `part` clears `has`, but nothing ever calls `drop` on a pooled layer (`openHold`/`leaveHold` never do). After that, the table's store keeps 20 full-size layers for its whole life. Every `foldRow` on any row of the table loops over all 20 for every axis, and `grow` widens all 20. A per-target store is thrown away when `held` reaches 0, but a table's store never is. The memory this costs is bounded by the peak, but it is never given back.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: function
- cause: pooled layers have no reclaim path
- confidence: sure

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 2 findings, files read: 7 -->
