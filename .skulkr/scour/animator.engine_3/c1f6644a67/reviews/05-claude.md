## A hold released through `openHold`'s `leave` never reshows its target when the commit's setter throws
- where: packages/animator/src/engine/holds.ts:185 (openHold, `leave`)
- scenario: `animator.hold({ target, value: 5 })` on a target whose `set` throws at release (the case `holds.release.test.ts` covers), then `h.release()`. `leaveHold` takes the hold off the target (its own `finally` parts the layer, drops `s.holds`, detaches), then rethrows; `leave` has no `finally`, so the `ctx.touch(state, true)` after it never runs. The target still shows the held 5 while nothing holds it any more and its committed value is unchanged, until some unrelated touch reads it again. It should fall back to what is left, the way `startHoldRows`'s `leave` does: there `rows.refill()` and `ctx.wake()` sit in a `finally`. The same applies to `cancel`, a fault, and the target's `stop`, which all go through this `leave`.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: reshow not in a finally
- confidence: likely

## A hold whose `value` function throws keeps the weight it just read, so it shows a stale value until the next time it is asked
- where: packages/animator/src/engine/holds.ts:172 (openHold, the `value` source), packages/animator/src/engine/holdStore.ts:107 (ask)
- scenario: `ask` reads the weight first (1), then calls `value`. The value throws, so `fail` sets `broken` and the values are left as the last ask wrote them. `l.weights[row]` stays 1, so the fold that follows in `frame`/`refold` mixes in that stale value at full weight. `onError` only queues the fault through `ctx.fail`, so the stale value shows until the fault is handled on a later frame. For a `fixed` hold (one the timeline opens with `fixed`), no ask happens until a touch, so it lasts until then. The doc says "from then the hold weighs nothing". The weight should drop to 0 in the same ask that broke it.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: weight read before value, not reset on value throw
- confidence: likely

## Files read
packages/animator/src/engine/handoff/start.ts
packages/animator/src/engine/handoff/takeBack.ts
packages/animator/src/engine/handoff/testing/fakeAnimate.ts
packages/animator/src/engine/holdAnimation.ts
packages/animator/src/engine/holdRows.ts
packages/animator/src/engine/holdStore.ts
packages/animator/src/engine/holds.ts

<!-- done: 2 findings, files read: 7 -->
