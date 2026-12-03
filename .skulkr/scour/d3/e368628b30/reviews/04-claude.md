## A transition chained after one of its parent's items was dropped never runs that item, so it never ends
- where: packages/d3/src/transition.ts:255 (makeStage → stage.schedule, the `parent.whenItemDone` loop)
- scenario: `const t = sel.transition(); t.end();` then item a is dropped: another transition of the same name starts on node a, `sel.filter(...).interrupt()` reaches it, or an undo removes node a so `lost` cancels it. After that, `t.transition().end()` is called, either while `t` is still running or from `t.on('end', …)`. The child schedules, tracks every item, and calls `parent.whenItemDone(a, …)`. `progress.whenDone` (transitionProgress.ts:83) returns without registering anything for a dropped item, and the child's own item a is never dropped, because `cancelItem` already ran before the child existed. What happens: the child's `itemsLeft` never reaches 0, so `end()` never resolves and neither 'end' nor 'interrupt' fires. Its `trackItem` entry stays in LIVE_ITEMS, and if `.remove()` is set its pending-removal registration stays too, until some later transition happens to interrupt node a. What should happen: an item already dropped in the parent is dropped in the child at schedule, as `cancelItem` would have done had the child existed then, and the child settles.
- evidence: read (traced schedule → whenDone → drop)
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: late child never learns of parent's earlier drops
- confidence: sure

## A pose transition between path poses that `pathPoseDescriptor.lerp` cannot pair dies on its first frame and leaves the node at its pre-join pose
- where: packages/d3/src/transitionTweens.ts:41 (poseTweenJob's interpolate), packages/d3/src/transition.ts:84 (seedFromPoses)
- scenario: a binding with `poseDescriptor: pathPoseDescriptor` (the override the `D3BindOptions` docs name) has an update whose `.pose()` turns a polygon into a polygon with a different vertex count. A line or area mark gaining a data point does this. Another case is `enterFrom` giving a rect path for a polygon mark. `seedsAny` only checks that `lerp` exists. `seedFromPoses` writes the prior pose back. The first tick with 0 < t < 1 calls `lerpPose`, which throws `pathPoseDescriptor.lerp: incompatible path shapes`. The animator retires the tween for the throw and calls `onCancel`, and `stops[i]` interrupts the item. What happens: the node stays at its prior pose for good, the data's pose that `.join()` set is lost, and the transition reports 'interrupt'. What should happen: a pair the lerp can't tween snaps to (or holds, then lands on) `to`, as d3 does for values it can't interpolate, or the transition refuses before it seeds anything.
- evidence: read (pathPoseDescriptor.ts:40-62 throws for any non-rect/rect, non-same-shape polygon pair)
- severity: medium
- fix: packages/d3/src/transitionTweens.ts, packages/d3/src/transition.ts
- size: function
- cause: lerp failure handled as an interrupt after seeding
- confidence: likely

## A 'start' handler that interrupts the item it is starting (or starts another transition of the same name on it) does not stop that item's tweens
- where: packages/d3/src/transitionRuns.ts:64 (createItemRuns → launch → spawn), packages/d3/src/transition.ts:208 (runItem → prepare)
- scenario: `t.on('start', () => sel.interrupt())`, or a 'start' handler that ends another transition of the same name on the first item's node. `prepare` builds the jobs and then calls `progress.start()`, which runs the handler. That handler drops item i: `runs.stop(i)` finds no handles yet and deletes the entry. Back in `spawn`, `jobs` is non-null, so it calls `interruptNode` (which also stops the other chain) and makes a fresh `handles` list. The `handles.get(i) !== list` guard compares against that new list, so every tween starts. What happens: the interrupted item keeps moving the node for its whole duration, untracked, and nothing can stop it but `animator.cancelKey`. What should happen: `spawn` rechecks `canceled()` after `prepare`, or `start` is emitted after the jobs are launched.
- evidence: read (traced)
- severity: low
- fix: packages/d3/src/transitionRuns.ts or packages/d3/src/transition.ts
- size: line
- cause: stop check made before user callback runs
- confidence: sure

## Two transitions chained off one stage interrupt each other, and both report 'interrupt'
- where: packages/d3/src/transitionRuns.ts:64 (launch), packages/d3/src/transition.ts:270 (chain)
- scenario: `const a = t.transition().pose(f); const b = t.transition().tween(…); t.end();`. When t finishes item i, a and b both run on it under the same cancel key. `interruptNode` skips them because they share a root. b's `animator.tween` then claims the key and cancels a's tween, and a's `onCancel` calls `stops[i]` → `root.cancelItem(i, true)`, which drops item i in b as well. b's new handle is then canceled by the `handles.get(i) !== list` guard. What happens: neither a nor b runs on any item. What should happen: in d3 the later sibling interrupts the earlier one and runs.
- evidence: read (traced)
- severity: low
- size: function
- cause: siblings share root and cancel key; key claim interrupts whole chain
- confidence: likely

## A transition refused for a descriptor with no `lerp`, when started from a chained transition's `end()`, leaves the chained one scheduled, tracked and never ending
- where: packages/d3/src/transition.ts:240 (stage.schedule)
- scenario: the poseDescriptor has no `lerp`, a join moves some node, and the caller runs `sel.transition().transition().tween(…).end()`. The child's `schedule` sets `scheduled = true`, arms removal and calls `runs.track` for every item. Only after that does it call `parent.schedule()`, where `refuseWithoutLerp` throws. The comment "so a refused transition can be started again and refused again" holds for the root alone. What happens: a second `end()` on the child returns its never-resolving promise without throwing, and its LIVE_ITEMS entries and pending removals stay. What should happen: the child refuses before it changes its own state.
- evidence: read
- severity: low
- size: line
- cause: refusal check only before root's state changes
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

<!-- done: 5 findings, files read: 14 -->
