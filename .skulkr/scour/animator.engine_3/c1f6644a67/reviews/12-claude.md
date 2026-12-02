# Findings: animator.engine_3

## A handed-off spring's `setTarget` called from its own `onDone` commits `next` with nothing animating it, where the main-thread spring ignores the call
- where: packages/animator/src/engine/handoff/start.ts:163 (handOffPhysics, setTarget)
- scenario: `animator.spring({ target, to: a, compositor: 'auto', onDone: () => h.setTarget(b) })` on an element target that is handed off. When the run ends, `launch`'s `end` calls `letGo` (sets `gone`) and then `ends.onDone`, while the entry is still on the table. In `onDone`, `setTarget(b)` gets past `ctx.has(seed.id)` (the entry is removed only after the tick returns true), sets `dest = b`, and calls `committing(s, b, () => run.replace(...))`. `s.set(b)` commits, and `replace` returns at once because `gone` is set. So the target jumps to `b` with no motion, and the handle then leaves the table. On the main thread, `startOffsetPhysics`'s `finish` sets `left` before `onDone`, so the same `setTarget` does nothing. The two paths answer the same call in two different ways, and the handed-off one teleports the target. The guard should check whether the run is still live (for example `gone`, or `ctx.has` plus the run not ended), not only whether it is on the table.
- evidence: read (start.ts setTarget; run.ts `end`/`letGo`/`replace`; offsetPhysics.ts `finish`/`leave`/setTarget)
- severity: low
- fix: packages/animator/src/engine/handoff/start.ts, packages/animator/src/engine/handoff/run.ts
- size: line
- cause: liveness checked by table membership, not run state
- confidence: likely

## A hold whose release hits a throwing setter never re-shows its target
- where: packages/animator/src/engine/holds.ts:185 (openHold, leave)
- scenario: a hold on a target whose `set` throws as the release commits (`handle.release()` or `cancel()`). `leaveHold` still takes the hold off (its `finally` parts the layer and drops `s.holds`) and then rethrows. `leave` has already set `gone`, and `ctx.touch(state, true)` comes after `leaveHold` with no `finally`, so it never runs: there is no refold and no frame request. `startHold.release`'s `finally` calls only `ctx.finish(id)`, which requests no frame either. Between frames, the target keeps showing the held value even though no hold is on it any more, until some unrelated frame shows it. `startHoldRows`'s `leave` does put its `refill`/`wake` in a `finally`, so the two hold paths handle the same failure differently. `ctx.touch` should go in a `finally` around `leaveHold`.
- evidence: read (holds.ts leave/leaveHold; holdAnimation.ts release; core.ts ctx.touch/finish; table.ts finish)
- severity: low
- fix: packages/animator/src/engine/holds.ts
- size: line
- cause: show step not in finally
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
