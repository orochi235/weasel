## A handed-off spring's `setTarget` called from its own `onDone` commits the new target with no motion, where the main-thread spring ignores it
- where: packages/animator/src/engine/handoff/start.ts:164 (handOffPhysics, setTarget)
- scenario: `animator.spring({ target: el, to: a, compositor: 'auto', onDone: () => h.setTarget(b) })`. The run lands: `end()` in run.ts lets go (`gone = true`), then calls `onDone` before the tick returns, so the id is still on the table. `setTarget` guards only on `ctx.has(seed.id)`, which is still true, so it runs `committing(s, b, () => run.replace(...))`. `replace` returns at once because the run is gone, but `s.set(b)` has already happened, so the element jumps to `b` with nothing animating it. The same call on the main-thread path (`startOffsetPhysics`, offsetPhysics.ts:165) returns on `left`, so the target stays at `a`. The decision is answered two different ways on two paths. `setVelocity` has the same `has` guard, but there `replace` is a no-op and nothing is committed.
- evidence: read (run.ts:126-132 `end` calls `ends.onDone` before the tick returns true; offsetPhysics.ts:130-135 and 164-165)
- severity: medium
- fix: packages/animator/src/engine/handoff/start.ts, packages/animator/src/engine/handoff/run.ts
- size: line
- cause: guard reads table membership, not whether the run has let go
- confidence: likely

## A taken-back run whose continuation throws as it starts stays on the table headless, then "finishes" at its old end time
- where: packages/animator/src/engine/handoff/takeBack.ts:43 (continueOnMainThread), reached from run.ts:133-138 (release)
- scenario: a compositor tween or coast is running and something takes it back, such as `animator.hold` on the target or a main-thread tween with `interrupt: false`, which calls `s.handoff.release()`. `release()` runs `letGo(null)` first, which cancels the browser animation, writes no inline value and sets `s.handoff = null`. It then calls `carryOn` → `continueOnMainThread`, where `target.commit(at(local))` (or the continuation's own commit of `dest`) throws from the target's setter. `child` stays null, and `ctx.defer(id, Infinity)` and `watchCompletion` never run. The parent row stays on the table with `due = motion.ms`. Until then it keeps `table.on(s)` occupied, so later compositor calls are refused with "another animation is moving its target", and nothing animates the element, which shows whatever inline style it last had. At `motion.ms` its tick calls `end(false)`: it reports an end, fires the caller's `onDone` as if it completed, and a coast commits its end value then, a jump. It should leave the table, as a run whose target setter throws does elsewhere (commit 878966d451).
- evidence: read (run.ts:108-117, 133-138, 150-160)
- severity: low
- fix: packages/animator/src/engine/handoff/run.ts
- size: function
- cause: release lets go before the continuation exists, with no cleanup on throw
- confidence: likely

## `setTarget`/`setVelocity` on a handed-off spring that was taken back while playing backward are silently dropped
- where: packages/animator/src/engine/handoff/start.ts:165 (handOffPhysics, setTarget), :186 (setVelocity)
- scenario: a compositor spring runs under a negative time scale (`h.setTimeScale(-1)` or a reversed outside clock), and is taken back (for example by a hold opening on its target). `continueOnMainThread` continues it backward as `startOffsetTween` (takeBack.ts:60-64), whose handle has no `setTarget` or `setVelocity`. `run.child` is that handle, so `child.setTarget?.(next)` is a silent no-op: the caller's retarget is dropped with no error, while the same handle before take-back, or a main-thread spring, honors it.
- evidence: read
- severity: low
- fix: packages/animator/src/engine/handoff/takeBack.ts
- size: function
- cause: backward continuation is a tween, losing the physics handle surface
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
