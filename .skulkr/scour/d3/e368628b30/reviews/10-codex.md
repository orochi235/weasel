## A join cancels exit transitions started by its own scene subscribers
- where: packages/d3/src/bind.ts:94 (d3Bind.join)
- scenario: A scene subscriber responds to a join update by starting a transition with .remove() on the updated mark. The outer join cancels the newly registered removal after its batch returns, even though it only needs to cancel removals pending before this join.
- evidence: read
- severity: medium
- fix: packages/d3/src/pendingRemovals.ts
- size: function
- cause: cancellation enumerates subscriptions after batch notifications
- confidence: sure

## An exit callback can receive ids that no longer exist and make join throw
- where: packages/d3/src/bind.ts:224 (exitSelection)
- scenario: A join updates A and retains exiting B for its exit callback. A scene subscriber reacting to the update removes B before the batch returns. exitSelection dereferences B's missing node after the join has already committed. The callback should only receive surviving exit marks from that join.
- evidence: read
- severity: medium
- fix: packages/d3/src/bind.ts
- size: function
- cause: stale exit ids across synchronous scene notifications
- confidence: sure

## A join selection can adopt a replacement node from a scene subscriber
- where: packages/d3/src/bind.ts:96 (d3Bind.join)
- scenario: A scene subscriber replaces an updated mark under the same id as the join batch publishes. The selection records the replacement's incarnation alongside the original mark's prior pose. Starting a transition on that selection rewinds and animates the replacement, which the join never bound.
- evidence: read
- severity: medium
- fix: packages/d3/src/bind.ts
- size: function
- cause: incarnation captured after scene notification
- confidence: sure

## Rolling back an outer scene batch leaves a pending exit canceled
- where: packages/d3/src/bind.ts:94 (d3Bind.join)
- scenario: While B runs an exit transition with .remove(), a caller opens scene.batch, rejoins B inside it, then throws to roll back the edit. The scene rolls back the rejoin, but the inner join already canceled B's exit irreversibly. B stays behind when the original exit would have removed it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/d3/src/pendingRemovals.ts
- size: design
- cause: pending removal canceled before the outer batch commits
- confidence: sure

## A canceled lazy removal registers permanent live entries when started
- where: packages/d3/src/transition.ts:299 (makeStage.schedule)
- scenario: Create an exit transition with .remove() and retain its handle. Rejoin the mark before calling end(), which drops the item and settles the stage. Calling end() afterward tracks the already-done item, then runItem skips it. Even a later selection interrupt cannot remove the live entry because progress.drop returns false. Repeating this sequence retains transitions under the live animator.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts
- size: function
- cause: scheduling registers items that already settled
- confidence: sure

## A canceled lazy transition can still consume and rewind a joined pose
- where: packages/d3/src/transition.ts:292 (makeStage.schedule)
- scenario: Join A from x=0 to x=100. Arm a lazy removal on the selection, then rejoin A to x=200 before starting that removal. The rejoin drops the old removal. Calling end() on the old handle still seeds A back to x=0, then skips the dropped item, leaving the mark there.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts
- size: function
- cause: pose seeding checks incarnation but ignores dropped progress
- confidence: sure

## A transition can spawn tweens after its interrupt teardown finished
- where: packages/d3/src/transitionRuns.ts:58 (createItemRuns.launch)
- scenario: Start A, then start B with the same name on the same mark. A's interrupt listener calls B.interrupt(). B resolves and tears down while interruptNode is stopping A, then launch allocates B's handles and starts its jobs anyway. A canceled B can still write to the mark.
- evidence: read
- severity: medium
- fix: packages/d3/src/transitionRuns.ts
- size: line
- cause: missing cancellation check after interrupt callbacks
- confidence: sure

## A disposed animator leaves delayed transitions waiting outside its teardown
- where: packages/d3/src/transitionRuns.ts:42 (createItemRuns.wait)
- scenario: Start a staggered transition and dispose its hosted animator before a delayed item starts. The animator has no job to cancel for that item, so its timer survives disposal and eventually calls the transition's start listener even though the animator is gone. With the documented infinite delay the item stays registered and end() never settles through animator teardown.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/animator/src/types.ts
- size: design
- cause: pending delays live outside animator lifecycle
- confidence: sure

## A start listener changes the pose after the tween has sampled it
- where: packages/d3/src/transition.ts:232 (createItemRunner)
- scenario: A transition start listener places the mark at x=30 before animating to x=100. The jobs already captured the prior x=0, so the first tick jumps back to x=0. The transition should sample after the start listener, as d3 does before initializing tweens.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts
- size: function
- cause: jobs prepared before start notification
- confidence: sure

## A lazy transition reads its default target from a later scene edit
- where: packages/d3/src/transition.ts:83 (seedFromPoses)
- scenario: Join A from x=0 to x=100, prepare a transition without an explicit pose, and edit A to x=150 before calling end(). The transition runs from x=0 to x=150 because it samples the target at schedule time. The documented default target is the pose its join set, x=100.
- evidence: read
- severity: medium
- fix: packages/d3/src/bind.ts, packages/d3/src/selection.ts
- size: function
- cause: joined pose sampled at scheduling
- confidence: sure

## The transition test rig advances past the requested time
- where: packages/d3/src/transitionRig.fixture.ts:56 (createTransitionRig.play)
- scenario: play(75, 50) advances the clock by 100 ms. A test sampling before a 90 ms tween ends can instead see its final value. The last step should advance the remaining 25 ms.
- evidence: read
- severity: low
- fix: packages/d3/src/transitionRig.fixture.ts
- size: line
- cause: final step is not clamped to remaining time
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
