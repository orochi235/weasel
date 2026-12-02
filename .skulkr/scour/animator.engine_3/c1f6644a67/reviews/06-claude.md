# Findings: animator.engine_3

## A hold whose release throws in the target's setter is never shown let go
- where: packages/animator/src/engine/holds.ts:185 (openHold, `leave`)
- scenario: `animator.hold({ target, value })`, then the target's `set` throws as `release()` commits. `leaveHold` still takes the hold off and detaches the target, because its `finally` blocks run. The throw then skips `ctx.touch(state, true)` on the next line of `leave`, and that call is what refolds the target and asks for a frame. `startHold`'s `release` runs only `ctx.finish(id)` in its `finally`. So between frames, an element target keeps showing the held value until some other animation happens to run a frame. What should happen: the target shows what is left (its committed value), as `holdRows`' `leave` makes sure of with `rows.refill()` and `ctx.wake()` in a `finally`. `leaveHold`'s own doc says "The caller shows what is left", and `openHold` does that only when nothing throws.
- evidence: read (holds.ts `leave` lines 185–191; core.ts `touch` refolds and calls `host.requestFrame()`; holdRows.ts `leave` keeps refill and wake in `finally`)
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: show step not in `finally`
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
