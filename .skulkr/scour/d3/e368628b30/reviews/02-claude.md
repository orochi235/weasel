# Findings: d3

## A transition chained after its parent dropped an item never ends, and leaves that item tracked on its node
- where: packages/d3/src/transition.ts:265 (makeStage, `chain`), packages/d3/src/transition.ts:236 (`schedule`, child branch)
- scenario: `const t = sel.transition(); await t.end();` where one node was interrupted (another transition of the same name started on it), removed mid-tween (undo, a join without `.exit()`), or reclaimed by a join's `cancelPendingRemoval`. Then `t.transition().pose(...).end()`. The parent dropped item i before the child existed, so `parent.cancelItem(i)` never reached the child. The child's `schedule` calls `parent.whenItemDone(i, …)`, and `progress.whenDone` returns at once for a dropped item. Child item i is never run, finished or dropped, so `itemsLeft` never reaches 0: the child's `end()` promise never resolves and neither `end` nor `interrupt` fires. `runs.track(i)` has also put the child's stop in `LIVE_ITEMS`, where it stays until some other chain happens to reach that node. The same happens when `chain()` is called while the parent is still in flight but already has a dropped item. Expected: the child drops that item too (interrupted if the parent's drop was an interrupt), as it would have if it had existed when the drop happened.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: a drop is pushed to existing children only; a late child is never told about it
- confidence: sure

## The first transition after a join tweens from the join-time pose, so a node still moving under an older transition jumps back when the new one starts
- where: packages/d3/src/transition.ts:73 (seedFromPoses), packages/d3/src/transition.ts:123 (itemEnds), packages/d3/src/bind.ts:156 (priorPosesOf)
- scenario: streaming updates, the common d3 update pattern: every 500 ms, `join()` then `.transition().delay((d, i) => i * 30).duration(750).end()`. When join N+1 runs, join N's transition is still moving a node. `priorPosesOf` records the node's mid-tween pose P. Join N+1's transition seeds `from = P` and writes P at schedule. The old tween is not interrupted until this item's delay ends (`interruptNode` runs in `launch`), so it keeps moving the node past P. When the delay ends, the new pose tween starts from the stale `seed.from = P`, and the node snaps back to where it stood at join time. d3 reads the start value when the item starts, from where the element stands. Expected: a node that another transition has moved since the join starts from its current pose, or the seed's write stops the transition holding the node.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts
- size: function
- cause: the start pose is captured at join time, while the interrupt waits for the item's start
- confidence: likely

## An update datum whose `.pose()` answers undefined writes an undefined pose, where an entering one is refused
- where: packages/d3/src/bind.ts:146 (joinValues), packages/d3/src/bind.ts:186 (applyJoin)
- scenario: a pose mapper that answers `undefined` for a datum with missing fields. On ENTER, `joinValues` throws ("enter node has no pose") before anything changes. On UPDATE it builds `pose: [undefined]`, and `applyJoin` calls `scene.setPose(id, undefined)`. The mark is left without a pose, and the next read of `node.pose` (render, hit test, a transition's `lerp`) fails far from the cause. One question, two answers. Expected: refuse it before the batch, as enter does, or leave the pose alone.
- evidence: read
- severity: low
- size: line
- cause: the undefined-pose check exists only on the enter path
- confidence: sure

## A delay or pose callback that throws leaves the transition's items tracked and its `end()` never settling
- where: packages/d3/src/transition.ts:225 (stage.schedule), packages/d3/src/transition.ts:188 (runItem / prepare)
- scenario: `.delay((d) => d.meta.offset)` throws on one datum. `schedule` has already set `scheduled = true` and called `runs.track(i)` for every item, then throws out of `end()` partway through `ids.forEach(runItem)`. Items after the throw never launch, so the stage never settles. A later `end()` returns the same unresolved promise, because `schedule` returns early. The tracked stops stay in `LIVE_ITEMS`. A `.pose()` or `.tween().from` that throws inside `prepare` after a delay does the same from inside the `after` timer. Expected: the throwing item is dropped, as an interrupt, so the rest of the transition settles and nothing stays tracked.
- evidence: read
- severity: low
- size: function
- cause: user callbacks run after state is committed, with no cleanup on throw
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

<!-- done: 4 findings, files read: 14 -->
