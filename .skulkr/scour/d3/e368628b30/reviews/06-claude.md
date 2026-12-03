# d3 findings

## A transition chained after its parent dropped an item never ends: that item waits forever on the parent
- where: packages/d3/src/transition.ts:255 (makeStage `chain`), packages/d3/src/transition.ts:217 (`schedule`, parent branch)
- scenario: `t = sel.transition(); t.end()`; item 0 is then dropped in `t` (another chain of the same name starts on its node, the node is undone away, or a join reclaims a removing node). Afterwards `t.transition().pose(f).end()` is called, either while `t` still runs (`schedule(true)`) or after it ended (lazy, scheduled by its own `end()`). The child registers `parent.whenItemDone(0, runItem)`, but `progress.whenDone` returns without doing anything for a dropped item, and `cancelItem` only cascades to children that existed at drop time. So the child's item 0 is never done or dropped: `itemsLeft` never reaches 0, the child's `end()` promise never resolves, neither `end` nor `interrupt` fires, and its `runs.track(0)` entry stays in `LIVE_ITEMS` until some later chain happens to interrupt that node. It should drop the item in the child at once, as `cancelItem` would have done had the child existed.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/d3/src/transitionProgress.ts
- size: function
- cause: dropped parent items not propagated to children made after the drop
- confidence: sure

## An earlier transition starting on a node interrupts a later-created one still waiting, the reverse of d3's exclusivity
- where: packages/d3/src/transitionRuns.ts:66 (`launch` → `interruptNode`), packages/d3/src/liveTransitions.ts:24 (interruptNode)
- scenario: `sel.transition().delay(100).pose(a).end(); sel.transition().delay(1000).pose(b).end();` (same name, separate chains). Both items are tracked at schedule. At 100 ms the first spawns and `interruptNode(animator, key, root)` stops every other tracked chain on the node, including the second, which is still in its delay. The second never runs and reports `interrupt`; the node ends at `a`. In d3, a starting transition interrupts the active one and cancels only pending transitions with *earlier* ids, so the second would run at 1000 ms and the node would end at `b`. The same happens whenever the earlier chain's delay ends before the later one's.
- evidence: read
- severity: medium
- fix: packages/d3/src/liveTransitions.ts, packages/d3/src/transitionRuns.ts, packages/d3/src/transition.ts
- size: function
- cause: interrupt ignores creation order; no per-chain id
- confidence: likely

## A chained transition whose root refuses (no `lerp`) is left scheduled, so a second `end()` returns a promise that never settles
- where: packages/d3/src/transition.ts:208 (makeStage `schedule`)
- scenario: a pose descriptor without `lerp`, a join with `enterFrom` (so a node needs seeding), and `sel.transition().transition().end()`. The child's `schedule` sets `scheduled = true`, arms its removal, and tracks its items before it calls `parent.schedule()`, which throws from `refuseWithoutLerp`. The comment says a refused transition "can be started again and refused again", and that holds for a root. But a second `child.end()` returns at `if (scheduled …)` without throwing, and gives back a promise that never resolves. The child's `LIVE_ITEMS` entries and any `registerRemoval` subscriptions stay held. The refusal should run, or the parent should be scheduled, before the child changes any state.
- evidence: read
- severity: low
- size: function
- cause: state set before parent.schedule() can throw
- confidence: sure

## A `.pose()`, `.tween()` from/to, or delay function that throws for one item leaves that item neither done nor dropped, so the transition never ends
- where: packages/d3/src/transition.ts:192 (runItem / `prepare`)
- scenario: `t.delay(100).tween({ name, from: (d) => d.missing.x, … }).end()` for a datum lacking `missing`. `prepare` runs inside the `after` timer, `itemJobs` throws there, and nothing marks the item. `end()` never resolves, `end`/`interrupt` never fire, and the item's live entry stays tracked. With no delay, the throw escapes `end()` midway through `ids.forEach(runItem)`: `scheduled` is already true and the seeds are written, so the later items never run and a retried `end()` hangs. A throwing user callback should drop the item, as an interrupt does, rather than leave the chain hanging.
- evidence: read
- severity: low
- size: function
- cause: no guard around user callbacks in prepare
- confidence: likely

## A lazy exit chain with `.remove()`, started after a later join reclaimed its key, deletes the rebound node
- where: packages/d3/src/bind.ts:84 (join → `cancelPendingRemoval`), packages/d3/src/transitionRemoval.ts:34 (arm)
- scenario: `.exit((e) => { pending = e.transition().remove(); })` with `pending.end()` called later, for instance after an await. Meanwhile a second `join()` brings the key back as an UPDATE. `cancelPendingRemoval` finds nothing to cancel because removals register only at `schedule`. When `pending.end()` runs, the node still has the incarnation the exit selection captured (`present` is true), so the transition removes a node that is bound data again. The join's reclaim only reaches chains that were already started.
- evidence: read
- severity: low
- fix: packages/d3/src/transitionRemoval.ts, packages/d3/src/pendingRemovals.ts
- size: function
- cause: reclaim registry filled only at schedule, not at `.remove()`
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
