## A transition chained after its parent already dropped an item never ends
- where: packages/d3/src/transition.ts:236 (makeStage → stage.schedule, parent branch)
- scenario: `const t = sel.transition(); t.end();` then one node's item is dropped (`sel.filter(d => d === a).interrupt()`, a same-name transition starting on that node, or the node undone out of the scene mid-tween), then `t.transition().pose(fn).end()` — either while `t` is still running (chain() auto-schedules) or after it ended. The child's `schedule` tracks every item and calls `parent.whenItemDone(i, runItem)`, but `progress.whenDone` returns silently for an item the parent dropped (transitionProgress.ts:84), and the parent's `cancelItem` only reached children that existed when it ran (transition.ts:258). The child's item for that node is never run, finished or dropped, so `itemsLeft` never reaches 0: the child's `end()` promise never resolves, neither `'end'` nor `'interrupt'` fires, and its stop stays in `LIVE_ITEMS` (and a `.remove()` on the child stays registered in `PENDING_REMOVALS`) until some other chain happens to reach the node. Expected: the child drops that item too (as an interrupt, if the parent's was), and settles.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: whenItemDone ignores dropped items instead of propagating the drop to late children
- confidence: sure

## A chained transition whose root refuses to start (no `lerp`) is left half-scheduled, and a retry hangs
- where: packages/d3/src/transition.ts:229 (makeStage → stage.schedule)
- scenario: a binding with a `poseDescriptor` lacking `lerp`, entering nodes with `.enterFrom()`; `const t2 = sel.transition().transition().tween({...}); t2.end()`. `t2.schedule` sets `scheduled = true`, arms its removal and calls `runs.track(i)` for every item before calling `parent.schedule()`, which throws from `refuseWithoutLerp`. The root is left unscheduled (so it can be refused again, as its comment intends), but `t2` is not: a second `t2.end()` returns at the `scheduled` guard and hands back a promise that never resolves, and `t2`'s stops sit in `LIVE_ITEMS` (and its pending removals, if `.remove()` was set) for nodes nothing runs on. Expected: the refusal leaves the child as unchanged as the root, so a retry throws again.
- evidence: read
- severity: low
- size: function
- cause: child marks itself scheduled and tracks items before its parent's refusal can throw
- confidence: sure

## An update's pose mapper answering `undefined` writes `undefined` into the scene, where an enter's is refused
- where: packages/d3/src/bind.ts:143 (joinValues)
- scenario: `.pose(d => d.visible ? rectOf(d) : undefined)` over data with one hidden datum. If that datum enters, `join()` throws "enter node has no pose" having changed nothing; if it updates an existing mark, `joinValues` wraps the `undefined` and `applyJoin` calls `scene.setPose(id, undefined)`, leaving a mark with no pose that the renderer, hit-testing and a later `.transition()` (`lerp(undefined, …)`) then read. Same question answered two ways; expected: the update path refuses an `undefined` pose as the enter path does (or both skip it).
- evidence: read
- severity: low
- size: line
- cause: undefined-pose check only on the enter path
- confidence: sure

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

<!-- done: 3 findings, files read: 14 -->
