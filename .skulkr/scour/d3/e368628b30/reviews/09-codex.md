## Interrupting from a start listener still launches the interrupted tweens
- where: packages/d3/src/transitionRuns.ts:51 (createItemRuns)
- scenario: A pose transition calls its own interrupt() from on('start'). prepare() emits the listener, the promise settles and stop() untracks the item, then spawn() installs a fresh handle list and starts the pose tween. The pose keeps changing after interruption, and an unrelated same-name transition can also be interrupted by the stray spawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation checked only before reentrant callbacks
- confidence: sure

## A throwing interpolator factory leaves the transition pending
- where: packages/d3/src/transitionRuns.ts:65 (createItemRuns)
- scenario: A custom tween's interpolate factory throws while building an interpolator, for example when a color pair fails validation. Animator invokes the factory synchronously inside job(), outside the d3 callback guard. With a delay this escapes the timer callback and the end() promise never resolves. A pose job already started for that item can finish without ever settling the item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded tween startup
- confidence: sure

## Starting through a child bypasses retry of a refused parent transition
- where: packages/d3/src/transition.ts:260 (makeStage)
- scenario: Join a node with a changed pose and a descriptor without lerp, then call end() on a chained child. The parent refuses, but the child has already marked itself scheduled and registered live entries. Retrying the child's end() gives a pending promise without retrying the parent or arranging any item completion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child scheduling committed before ancestor validation
- confidence: sure

## A child dropped before scheduling registers live entries it cannot release
- where: packages/d3/src/transition.ts:262 (makeStage)
- scenario: Build a two-stage chain. When the parent's start listener calls selection.interrupt(), the root drops each item through both stages before it schedules the child. The child then tracks already-dropped items, and the repeated drop in queueBehind() skips stop(). The animator's live map retains the otherwise finished chain.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional tracking of completed items
- confidence: sure

## Locking a node before its exit finishes strands end()
- where: packages/d3/src/transitionProgress.ts:66 (createTransitionProgress)
- scenario: Start a duration-only .remove() exit, then lock its node's layer before the final frame. The removal waiter throws because the scene refuses the delete. finish() has already marked the item done, but the exception skips later waiters and settle(), leaving end() pending and a chained stage waiting indefinitely.
- evidence: read
- severity: medium
- fix: packages/d3/src/transitionRemoval.ts
- size: function
- cause: waiter exception skips completion
- confidence: sure

## Locking a node between join and transition start leaves a half-scheduled transition
- where: packages/d3/src/transition.ts:267 (makeStage)
- scenario: Join a changed pose, lock its layer, then call end(). The seed write fails with the scene's lock error after live entries are registered and prior poses are consumed. Unlocking and retrying leaves end() pending because the stage is already marked scheduled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seed writes outside startup failure handling
- confidence: sure

## A failed join can cancel a running exit permanently
- where: packages/d3/src/bind.ts:85 (d3Bind)
- scenario: Start an exit removal for a key. Lock its layer, try to rejoin the key with a new pose, and unlock. The attempted join throws on setPose, but it has already canceled the exit and released its removal, so the node is left behind even though the rejoin never succeeded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit cancellation precedes successful join
- confidence: sure

## An old selection can interrupt a replacement node's transition
- where: packages/d3/src/selection.ts:64 (createSelection)
- scenario: Keep a selection, remove its mark, and join a replacement under the same key. Start a named transition on the replacement, then call the old selection's interrupt(name). Its id-only lookup stops the replacement, although starting a transition from that same old selection would reject the replacement by incarnation.
- evidence: read
- severity: medium
- fix: packages/d3/src/liveTransitions.ts, packages/d3/src/transitionRuns.ts
- size: function
- cause: interrupt namespace ignores node incarnation
- confidence: sure

## An exit callback can make the merged selection adopt a replacement node
- where: packages/d3/src/bind.ts:91 (d3Bind)
- scenario: Join an updated mark and an exiting mark. In the exit callback, rebuild the updated mark under its old id. The merged selection captures incarnations after the callback, so its first transition writes the old mark's prior pose into the replacement and animates the replacement as though the join had bound it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incarnations captured after user callback
- confidence: sure

## Seed writes can reach a replacement node during synchronous scene notification
- where: packages/d3/src/transition.ts:84 (seedFromPoses)
- scenario: Transition two updated nodes. A synchronous scene subscriber reacts to the first seed pose by removing and replacing the second node. The seed write loop uses the id it checked earlier and writes the old second node's pose to the replacement. The subsequent incarnation check drops the item after that write.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale incarnation check across scene writes
- confidence: sure

## A delay callback can install a timer after it interrupts its transition
- where: packages/d3/src/transitionRuns.ts:81 (createItemRuns)
- scenario: A delay callback interrupts its own transition and returns a long delay. Teardown runs before there is a timer to clear, then launch() installs the timer anyway. The expired callback eventually sees cancellation, but until then the timer retains the canceled transition and its data.
- evidence: read
- severity: low
- fix:
- size: line
- cause: delay scheduled after reentrant teardown
- confidence: sure

## Entering without a payload mapper can violate the scene's data type
- where: packages/d3/src/bind.ts:150 (joinValues)
- scenario: Bind a scene whose mark payload is { label: string } and give an entering datum a pose without setting .payload(). The join stores {}, so a renderer or later exit handler calling node.data.label.toUpperCase() throws despite the scene and exit selection guaranteeing a string label.
- evidence: read
- severity: medium
- fix: packages/d3/src/types.ts
- size: design
- cause: unchecked empty payload cast
- confidence: sure

## Sparse input creates phantom items that prevent a transition from ending
- where: packages/d3/src/bind.ts:237 (keysOf)
- scenario: Join an array with entries at indexes 0 and 2 and a hole at index 1, as can happen when an indexed feed has gaps. The join enters two marks but returns a selection of length three. An end() transition schedules only the two occupied ids, leaving the hole counted as an outstanding item forever. each() also invokes its callback for the hole with an undefined id.
- evidence: read
- severity: low
- fix: packages/d3/src/selection.ts, packages/d3/src/transition.ts
- size: function
- cause: sparse keys and dense item accounting
- confidence: sure

## A duration-only transition keeps running after its node is removed
- where: packages/d3/src/transition.ts:153 (itemJobs)
- scenario: Start a transition with no pose change and no custom tween, then remove its node from the scene. Pose and custom jobs check for node loss on each tick, but a hold has an empty tick. A long hold keeps the missing node's chain registered until the full duration elapses, and an infinite hold keeps it registered indefinitely.
- evidence: read
- severity: low
- fix: packages/d3/src/transitionTweens.ts
- size: function
- cause: hold job omits node-loss check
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

<!-- done: 14 findings, files read: 14 -->
