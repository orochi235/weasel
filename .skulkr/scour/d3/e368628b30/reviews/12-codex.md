## A scene subscriber can make an exit join throw after committing
- where: packages/d3/src/bind.ts:224 (exitSelection)
- scenario: Bind A and B, then join only A with a custom exit callback while a scene subscriber removes B in response to the committed update of A → the exit selection dereferences the missing B and the join throws after applying A's update. Exit construction should skip B once it is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit IDs are dereferenced after synchronous scene notifications without revalidation
- confidence: likely

## A join can adopt a replacement node created by its own scene subscriber
- where: packages/d3/src/bind.ts:95 (d3Bind.join)
- scenario: A scene subscriber replaces A under the same ID when notified of a join that updates A → the returned selection captures the replacement's incarnation and its next transition can seed the replacement with the old A's prior pose. The selection should belong to the node the join actually wrote.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bound incarnation is sampled after the batch has notified subscribers
- confidence: likely

## A reclaimed exit leaks its live entry when the canceled lazy transition is later started
- where: packages/d3/src/transition.ts:299 (makeStage.schedule)
- scenario: In an exit callback keep a handle from `exit.transition().remove()`, rejoin the key before calling that handle's `.end()`, then call it → reclaim already marked the item dropped, but scheduling registers a live stop anyway. The runner skips the item, and later interruptions cannot untrack it because dropping it again returns false. Repeating this flow keeps abandoned stages reachable from the animator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional live tracking of pre-dropped items
- confidence: sure

## An interrupt listener can cause a superseded transition to spawn tweens anyway
- where: packages/d3/src/transitionRuns.ts:58 (createItemRuns.launch)
- scenario: Run A, then start same-name B while A's interrupt listener starts same-name C. While B is interrupting A, C drops the still-waiting B and starts. B resumes and spawns under the same cancel key, canceling C and writing to the scene despite already being interrupted. C should retain control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation is checked before interrupting peers but not after their listeners run
- confidence: sure

## A replacement node's selection interrupts transitions belonging to the old node
- where: packages/d3/src/selection.ts:67 (createSelection.interrupt)
- scenario: Start a delayed transition on A, replace A under the same ID, then call interrupt on the replacement's freshly joined selection → the old transition fires its interrupt listener even though the replacement had no transition. This is observable before the old delay would have detected the lost node.
- evidence: read
- severity: low
- fix: packages/d3/src/liveTransitions.ts, packages/d3/src/transitionRuns.ts, packages/d3/src/transition.ts
- size: design
- cause: the live-item lookup checks the selection's incarnation but does not distinguish the registered items' incarnations
- confidence: sure

## Interrupting a selection from its seed-pose notification misses the transition being started
- where: packages/d3/src/transition.ts:292 (makeStage.schedule)
- scenario: Rejoin a moved mark and start a transition, with a scene subscriber that interrupts the selection when the seed write restores the old pose → the subscriber runs before the item is registered in the live table, so the transition continues animating the mark. An interrupt during this already-scheduled transition should stop it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seed writes notify subscribers before live tracking is installed
- confidence: likely

## The start listener can let an older transition interrupt its own replacement
- where: packages/d3/src/transition.ts:233 (createItemRunner)
- scenario: Start A with a start listener that immediately creates and starts same-name B on its node → A is still marked waiting during its start event. B drops A if A was created first, but if B was built first as a reusable handle and its start is triggered by A's listener, B treats A as a newer waiting item and leaves it active. A then resumes and interrupts B, despite A already having emitted its own start before B began.
- evidence: read
- severity: low
- fix: packages/d3/src/transitionRuns.ts, packages/d3/src/liveTransitions.ts
- size: function
- cause: public start event precedes marking the item running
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

<!-- done: 7 findings, files read: 15 -->
