# d3 findings

## A transition chained after its parent dropped an item never ends
- where: packages/d3/src/transition.ts:254 (makeStage → handle.chain / stage.schedule)
- scenario: `t = sel.transition().end()`; one node is interrupted mid-tween (another chain of the same name reaches it, `sel.interrupt()` on a filtered subset, or the node is removed/undone → `lost`). Then `t.transition().pose(f).end()`. The child registers `parent.whenItemDone(i, …)` for every item, but `progress.whenDone` returns silently for a dropped item (transitionProgress.ts:83), and the `cancelItem` cascade that would drop the child's item ran before the child was in `children`. The child's item stays not-done forever, so its `end()` promise never resolves, `'end'`/`'interrupt'` never fire, and its `stops[i]` stays in LIVE_ITEMS (`runs.track` in schedule) until something interrupts that node. It should drop the item as the cascade would, as interrupted.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: late child misses drop cascade
- confidence: sure

## A seeded item delayed past another chain's tweens starts from its stale join-time pose
- where: packages/d3/src/transition.ts:131 (itemEnds), 69 (seedFromPoses)
- scenario: join 1 + `transition().duration(500).end()`. At 200 ms, join 2 + `transition().delay((d,i)=>i*100).end()`. Join 2 captures prior pose P200 and seeds it. The first chain keeps tweening each node toward target 1 until the new item spawns (`interruptNode` runs only in `launch`), so it overwrites the seed. When a delayed item starts, `itemEnds` returns `seed.from` = P200, not where the node stands, and the node jumps back. The `runItem` comment promises "where the node stands then". Re-joining with a staggered delay is ordinary d3 usage.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts
- size: function
- cause: seed `from` captured at join, not at start
- confidence: likely

## Interrupting from a `'start'` listener leaves the starting item's tweens running
- where: packages/d3/src/transitionRuns.ts:61 (launch → spawn), packages/d3/src/transition.ts:208 (prepare)
- scenario: `t.on('start', () => t.interrupt())` (or `sel.interrupt()`). `prepare` emits `start` before any job exists. The interrupt's `runs.stop(i)` finds no handles. `spawn` then makes a fresh `handles` list and starts every job. The `handles.get(i) !== list` guard only catches a stop that lands during a `job()` call. So that item tweens and writes poses for its whole duration after the interrupt, and `finish` then ignores it because the stage is canceled.
- evidence: read (traced)
- severity: low
- fix: packages/d3/src/transitionRuns.ts
- size: line
- cause: no canceled re-check after prepare
- confidence: sure

## Custom tween with a numeric array/record and no `interpolate` throws on its first tick
- where: packages/d3/src/transitionTweens.ts:64 (customTweenJob)
- scenario: `.tween({ name: 'c', from: () => [0, 0], to: () => [10, 5], apply })`. The animator tweens numeric arrays and records itself (axes path, tweenAnimation.ts:22). But `customTweenJob` always passes a per-tick `interpolate` fallback, which turns that path off and throws "non-numeric value" on the first frame. The animator retires the tween, so the item is interrupted only once its delay has ended, not refused at the call. With no fallback, the animator would tween the value, or refuse it up front.
- evidence: read
- severity: low
- size: line
- cause: fallback interpolate shadows animator axes
- confidence: likely

## A `.pose()` mapper answering `undefined` refuses an entering datum but writes `undefined` to an updating one
- where: packages/d3/src/bind.ts:146 (joinValues)
- scenario: `.pose(d => d.visible ? rect(d) : undefined)`. On enter, `join()` throws "enter node has no pose". On update, `[undefined]` is truthy, so `applyJoin` calls `scene.setPose(id, undefined)` and the mark is left with no pose. The same question is answered two ways.
- evidence: read
- severity: low
- size: line
- cause: update path skips undefined check
- confidence: sure

## `.end()` on a chained transition whose root refuses (no `lerp`) leaves the child half-scheduled
- where: packages/d3/src/transition.ts:226 (stage.schedule)
- scenario: The pose descriptor has no `lerp`, so a seed needs one. `sel.transition().transition().remove().end()`: the child sets `scheduled = true`, arms its removal and tracks its items, then `parent.schedule()` throws from `refuseWithoutLerp`. The root is clean ("can be started again"), but the child is not. A second `end()` returns a promise that never resolves. Its LIVE_ITEMS stops, once another chain reaches the node, call `root.cancelItem(i, true)` and drop the unscheduled root's items. A later join's `cancelPendingRemoval` does the same through the armed removal.
- evidence: read
- severity: low
- size: function
- cause: child mutates state before parent's refusal
- confidence: sure

## A user callback throwing during an item's start hangs the transition
- where: packages/d3/src/transition.ts:204 (runItem → prepare → itemEnds/itemJobs)
- scenario: A transition `.pose(fn)`, a tween's `from`/`to` or a delay function throws for one item. With a delay, the throw escapes from the `after` callback. The item is never finished or dropped, so `end()` never resolves and the item stays tracked in LIVE_ITEMS. With no delay, it throws out of `.end()` after `scheduled = true`, after the seeds are written and after some items are already running, so the transition can neither be retried nor end. `join()` takes care to throw having changed nothing (bind.ts:131); the transition path does not.
- evidence: read
- severity: low
- size: function
- cause: no drop on throwing user callback
- confidence: likely

## Files read
packages/d3/src/bind.ts
packages/d3/src/cancelKey.ts
packages/d3/src/index.ts
packages/d3/src/liveTransitions.ts
packages/d3/src/pbt.fixture.ts
packages/d3/src/pendingRemovals.ts
packages/d3/src/selection.ts
packages/d3/src/transition.ts
packages/d3/src/transitionHandle.ts
packages/d3/src/transitionProgress.ts
packages/d3/src/transitionRemoval.ts
packages/d3/src/transitionRuns.ts
packages/d3/src/transitionTweens.ts
packages/d3/src/types.ts

<!-- done: 7 findings, files read: 14 -->
