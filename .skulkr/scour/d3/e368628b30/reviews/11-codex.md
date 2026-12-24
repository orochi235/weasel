## A scene subscriber can make a committed join throw before calling its exit handler
- where: packages/d3/src/bind.ts:225 (exitSelection)
- scenario: Join a new mark while retaining an old mark for an exit callback. A scene subscriber synchronizing the layer removes the old mark when the join batch publishes. The exit builder dereferences the missing node, so join throws after committing the new mark. The exit callback should receive only exits still present from that join.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: exit membership is assumed stable across batch notification
- confidence: sure

## A join can adopt a replacement inserted by a scene subscriber
- where: packages/d3/src/bind.ts:96 (d3Bind.join)
- scenario: A scene subscriber replaces an updated mark under the same id when the join batch publishes. Starting the returned selection's transition rewinds the replacement to the pre-join pose because the join captured the replacement's incarnation. The selection should identify the mark the batch updated.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: incarnation captured after scene notification
- confidence: sure

## Starting a successor from an interrupt listener can resurrect the interrupted tween
- where: packages/d3/src/transitionRuns.ts:58 (createItemRuns.launch)
- scenario: A is running on a mark. Starting B with the same name interrupts A. A's interrupt listener immediately starts C with that name. C drops the still-waiting B and starts its own tween. B then resumes spawning because it never checks cancellation after interruptNode, replaces C under the animator key, and writes despite having been interrupted. C should remain in control.
- evidence: read
- severity: medium
- fix: packages/d3/src/liveTransitions.ts
- size: function
- cause: synchronous interrupt callbacks invalidate the starter
- confidence: sure

## Interrupting during the seed notification leaves canceled items registered
- where: packages/d3/src/transition.ts:299 (makeStage.schedule)
- scenario: An update transition rewinds a mark to its prior pose. A scene subscriber detects the rewind and calls the handle's interrupt method. Teardown runs before tracking, then schedule resumes and registers every item. Each runner returns immediately because progress is canceled, leaving the live entries attached to the long-lived animator. Repeating this sequence accumulates entries.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: scheduling resumes after synchronous teardown
- confidence: sure

## The transition test clock can advance beyond the requested time
- where: packages/d3/src/transitionRig.fixture.ts:56 (createTransitionRig.play)
- scenario: A test calls play(75) with the usual 50 ms step to inspect an animation at 75 ms. The fixture runs two full steps and samples at 100 ms, which can also fire completion and launch a chained stage early.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: final clock step uses the full interval
- confidence: sure

## A running tween can overwrite the pose committed by a later plain join
- where: packages/d3/src/bind.ts:94 (d3Bind.join)
- scenario: Animate a mark from x=0 to x=100. Halfway through, join fresh data for the same key with x=200 and no transition, such as when switching to a view that snaps to the latest values. The join writes 200, but the next old animation frame overwrites it and the mark finishes at 100. The latest join's pose should persist.
- evidence: read
- severity: medium
- fix: packages/d3/src/liveTransitions.ts, packages/d3/src/transition.ts
- size: design
- cause: joins revoke pending removals without invalidating older pose writers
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

<!-- done: 6 findings, files read: 15 -->
