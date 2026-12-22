## An exit callback can crash after a scene subscriber removes an exiting node
- where: packages/d3/src/bind.ts:224 (exitSelection)
- scenario: A join updates A and hands off exiting B via .exit(). A scene subscriber reacting to A's update removes B during batch notification. The join then dereferences the missing B while constructing the exit selection, throwing after A's update committed. It should omit the already-removed exit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit IDs are used after notification without checking their nodes
- confidence: sure

## A join rolled back by an outer scene batch still cancels the old exit
- where: packages/d3/src/bind.ts:94 (d3Bind.join)
- scenario: An exit animation is removing B. Inside scene.batch(), a join brings B back, then another edit in the same batch throws. The document rolls back but B's pending exit was already canceled, leaving it in the scene indefinitely. Cancellation should follow the successful outer commit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transition cancellation runs outside the scene transaction
- confidence: sure

## Custom scene geometry silently falls back to rectangle interpolation
- where: packages/d3/src/selection.ts:49 (createSelection.transition)
- scenario: Bind marks to a scene configured with a non-rect pose descriptor and start a pose transition using the animator option. Omitting the separately optional descriptor makes the transition use rectangle interpolation for a non-rect pose. The binding should use the scene's geometry or require an explicit override for that pose type.
- evidence: read
- severity: medium
- fix: packages/d3/src/types.ts
- size: design
- cause: unconditional rectangle fallback for generic poses
- confidence: likely

## A reclaimed lazy exit can still rewind the mark when its old handle is awaited
- where: packages/d3/src/transition.ts:292 (makeStage)
- scenario: Keep the handle from an exit callback's exit.transition().remove() without calling end(). Rejoin the key at a new pose, which drops the old removal item. Call end() on the stored handle. Its root still seeds every present node, so it writes the exit selection's old pose over the new join. The dropped item never runs a tween to restore the pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seeding checks incarnation without checking whether the item was dropped
- confidence: sure

## Scheduling already-dropped items leaves live transition entries behind
- where: packages/d3/src/transition.ts:299 (makeStage)
- scenario: Create a lazy exit removal, reclaim its key in another join, then call end() on the old handle. Cancellation previously attempted to untrack the item before it had been tracked. Scheduling now tracks it, but runItem skips the done item and later interruptions cannot untrack it because drop returns false. Repeating this retains each old transition on the shared animator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional registration of completed items
- confidence: sure

## An interrupt listener can leave a canceled transition spawning orphan tweens
- where: packages/d3/src/transitionRuns.ts:58 (createItemRuns.launch)
- scenario: Start A and then start B with the same name on the same mark. In A's interrupt listener call B.interrupt(), for example during view teardown. B's teardown finds no job handles yet. B then returns from interruptNode and spawns its tweens anyway, so a settled, interrupted transition continues writing poses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no cancellation check after synchronous interruption callbacks
- confidence: sure

## A delayed transition survives animator cancellation
- where: packages/d3/src/transitionRuns.ts:43 (createItemRuns.wait)
- scenario: Start a delayed transition and call animator.cancelAll() before the first item starts, as when clearing animations before replacing a view. The animator has no entries for the delayed items, so their timers still fire and start new tweens after cancellation. An infinite delay also leaves its end promise pending through animator disposal.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/animator/src/types.ts
- size: design
- cause: waiting items are owned solely by the timer path
- confidence: sure

## Removing a mark during a tween factory can still report start and interrupt another run
- where: packages/d3/src/transition.ts:232 (createItemRunner.prepare)
- scenario: A custom tween's from callback replaces its mark while preparing values. Preparation succeeds and emits start even though the selection's incarnation is gone. Launch then claims the namespace identified only by scene, name, and node ID and can interrupt an animation started for the replacement by a scene subscriber. The lost item should be dropped before it claims the namespace or reports start.
- evidence: read
- severity: medium
- fix: packages/d3/src/transitionRuns.ts
- size: function
- cause: incarnation checked before user callbacks only
- confidence: sure

## A transition can remove a node after its handle has been interrupted
- where: packages/d3/src/transitionProgress.ts:70 (createTransitionProgress.finish)
- scenario: Start a two-mark parent transition and chain a child. Arm parent.remove() after the child has queued behind the parent. When the first mark finishes, the child starts and its start listener interrupts the parent. Parent teardown clears the waiter map and releases registered removals, but finish still walks its captured list and invokes the first mark's removal. A canceled stage should stop dispatching queued work.
- evidence: read
- severity: medium
- fix: packages/d3/src/transitionRemoval.ts
- size: function
- cause: finish dispatches a detached waiter list after cancellation
- confidence: sure

## Empty typed scene layer names are rejected as absent
- where: packages/d3/src/bind.ts:80 (d3Bind.join)
- scenario: Supply a scene with an empty-string layer ID through systemLayers and bind to it explicitly. The truthiness guard produces the no-layers error even though the option names an existing layer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on a string identifier
- confidence: likely

## Interrupting from a pose callback can emit start after interrupt
- where: packages/d3/src/transition.ts:233 (createItemRunner.prepare)
- scenario: Configure a pose callback that calls its own transition's interrupt() when an application condition changes during the delay, then returns a valid pose. The interrupt event fires and end resolves, but preparing the jobs still calls progress.start(), so a start listener runs after teardown. A canceled item should not produce a start notification.
- evidence: read
- severity: medium
- fix: packages/d3/src/transitionProgress.ts
- size: line
- cause: start notification lacks a post-callback cancellation check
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
packages/d3/src/transitionRig.fixture.ts
packages/d3/src/transitionRuns.ts
packages/d3/src/transitionTweens.ts
packages/d3/src/types.ts

<!-- done: 11 findings, files read: 15 -->
