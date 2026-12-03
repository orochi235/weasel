# d3 findings

## A transition chained after its parent already dropped an item never ends, and keeps that item tracked forever
- where: packages/d3/src/transition.ts:249 (makeStage → handle.chain), packages/d3/src/transition.ts:213 (stage.schedule)
- scenario: `const t = sel.transition().pose(f); t.end();` with two nodes. Node 0 is interrupted (another chain of the same name starts on it, or `sel.filter(...).interrupt()`) or lost (an undo removes it), so `t`'s progress drops item 0 (`itemDropped[0] = true`). `t` is still running item 1. Now `t.transition().pose(g).end()` (typical inside an `.on('start')` or a later UI step). `chain()` sees `scheduled && !ended` and calls `next.stage.schedule(true)`, which calls `parent.whenItemDone(0, runItem)`. `progress.whenDone` returns at once for a dropped item (`if (itemDropped[i]) return;`) and never runs `fn`, and `cancelItem` already propagated to the children that existed *at the time*, which did not include this one. The child's item 0 is never done, so `itemsLeft` never reaches 0: its `end()` promise never resolves and neither `end` nor `interrupt` fires. Its `runs.track(0)` entry also stays in `LIVE_ITEMS` until something else of that name happens to start on node 0. The same happens when the child is chained after the parent ended (`!scheduled` branch) and `.end()` is called on it. Expected: the child drops (or interrupts) every item its parent already dropped, as `cancelItem` does for children that existed before the drop.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: drop propagates only to children existing at drop time
- confidence: sure

## A chained stage scheduled after its item was dropped tracks that item and never untracks it
- where: packages/d3/src/transition.ts:220 (stage.schedule, `ids.forEach((_, i) => runs.track(i))`)
- scenario: `const t = sel.transition(); t.transition().pose(g); t.end();` where one node of `sel` was removed between `join()` and `t.end()` (an undo, any outside `scene.remove`). Root `schedule` runs `runItem(i)` → `lost(i)` → `root.cancelItem(i)` → `child.cancelItem(i)`, which drops the child's item and calls `runs.stop(i)` (untracking nothing, since the child isn't scheduled yet). Then the root's loop calls `child.schedule()`, which calls `runs.track(i)` for every item, the dropped one included. Nothing untracks it: `finish` never runs for a dropped item, and a later `interruptNode` on that key calls the stop, whose `progress.drop` returns false so `runs.stop` (and its untrack) is skipped. The entry, holding a closure over the stage, ctx and scene, lives in `LIVE_ITEMS` for the animator's lifetime. Expected: `schedule` tracks only items not already done.
- evidence: read
- severity: low
- size: line
- cause: track ignores already-dropped items
- confidence: sure

## A transition starting on a node interrupts newer transitions still waiting there, where d3 cancels only older ones
- where: packages/d3/src/transitionRuns.ts:71 (launch → `interruptNode(animator, keys[i], root())`), packages/d3/src/liveTransitions.ts:24 (interruptNode)
- scenario: `sel.transition().delay(500).pose(A).end(); sel.transition().delay(1000).pose(B).end();` (queueing two moves by delay, both unnamed). At 500 ms the first transition's item spawns and `interruptNode` stops every other chain tracked on the node — including the second, which is only waiting on its delay. The second emits `interrupt` and never runs; the node ends at A. In d3, a transition starting cancels only pending transitions created *before* it (lower id); the second would start at 1000 ms and move the node to B. Expected: a starting transition interrupts the active one and cancels only earlier-created waiting ones; `LIVE_ITEMS` would need the chains' creation order.
- evidence: read
- severity: medium
- fix: packages/d3/src/liveTransitions.ts, packages/d3/src/transitionRuns.ts, packages/d3/src/transition.ts
- size: function
- cause: interrupt ignores creation order
- confidence: likely

## A custom `.tween()` of number arrays or number-field objects without `interpolate` throws on its first tick
- where: packages/d3/src/transitionTweens.ts:62 (customTweenJob, fallback `interpolate`)
- scenario: `t.tween({ name: 'fill', from: () => [1, 0, 0], to: () => [0, 0, 1], apply })` or `from: () => ({ x: 0, y: 0 })`. Because the d3 layer always passes a per-tick `interpolate` when the tween has no factory, the animator's `startTween` skips its own axes path (`axesOf` handles numbers, plain number arrays and number-field objects) and calls the fallback, which throws "non-numeric value without an interpolate factory" from inside the tick. The animator retires the tween as an error, its `onCancel` interrupts the item, and the transition emits `interrupt` instead of tweening. The animator itself tweens these shapes, and refuses a truly untweenable value at `tween()` start precisely so the throw never happens on a tick. Expected: pass no `interpolate` for values the animator's axes cover (or for any value, letting `startTween` refuse at start).
- evidence: read
- severity: medium
- size: line
- cause: fallback interpolate overrides animator axes path
- confidence: sure

## A lazy exit transition with `.remove()` deletes a node that a later join already rebound
- where: packages/d3/src/bind.ts:88 (join, `cancelPendingRemoval` loop), packages/d3/src/transition.ts:219 (schedule arms removal)
- scenario: `.exit((ex) => { pendingExit = ex.transition().remove(); })` with `pendingExit.end()` called later (e.g. after a coordinated enter animation). Before `end()`, the key comes back in another join: `cancelPendingRemoval` finds nothing registered (removal is armed only at `schedule`), so the node is rebound as UPDATE with the same incarnation. When `pendingExit.end()` runs, the exit transition tweens it and `arm()` then deletes it: `present(i)` is still true because the node object never left the scene. Expected: a join reclaiming a key stops every exit transition built on it, armed or not (e.g. register removal intent at `.remove()` time, or check at arm that the node is still absent from its binding).
- evidence: read
- severity: low
- fix: packages/d3/src/transitionRemoval.ts, packages/d3/src/transition.ts
- size: function
- cause: pending removal registered only once scheduled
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

<!-- done: 5 findings, files read: 14 -->
