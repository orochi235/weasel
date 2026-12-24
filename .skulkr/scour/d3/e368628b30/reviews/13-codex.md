## An earlier selection can undo a later join's pose update
- where: packages/d3/src/transition.ts:80 (seedFromPoses)
- scenario: Join a mark at x=10 and retain that selection. Join it again at x=20, then start the first selection's transition. Its incarnation still matches, so its stale prior pose rewinds the mark to x=10, even though that selection had no pose change and the newer join already placed it at x=20.
- evidence: read
- severity: medium
- fix: packages/d3/src/bind.ts, packages/d3/src/selection.ts
- size: design
- cause: prior pose ownership survives a subsequent join
- confidence: sure

## The join can capture a replacement mark as its own
- where: packages/d3/src/bind.ts:96 (d3Bind.join)
- scenario: A scene subscriber synchronously replaces a bound mark under the same key when the join batch publishes. The selection captures the replacement's incarnation, then a transition applies the original mark's prior pose to that replacement. The selection should exclude the replacement as it does for replacements made by the exit callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incarnation captured after batch notification
- confidence: sure

## A subscriber removing an exit mark can make the join throw after commit
- where: packages/d3/src/bind.ts:226 (exitSelection)
- scenario: Join new data with an exit callback and a scene subscriber that removes a now-obsolete mark when it sees the updated data. The outer join still builds an exit selection for that removed id and dereferences the missing node. The surviving exit marks should reach the callback and the committed join should return its selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit diff reused after publishing mutations
- confidence: sure

## A chained stage tracks items that were already dropped
- where: packages/d3/src/transition.ts:299 (makeStage.schedule)
- scenario: Build a parent and child before calling end(), and have the parent's delay mapper throw for one datum. The parent drops the child item before the child schedules. The child then tracks that item anyway. The second drop in queueBehind sees it already done, so it never untracks. Keeping the animator alive retains the dead entry and its transition after the chain settles.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tracking ignores prior item teardown
- confidence: sure

## A transition interrupted while superseding another still launches its tween
- where: packages/d3/src/transitionRuns.ts:58 (createItemRuns.launch)
- scenario: Start A, register an interrupt listener on A that calls B.interrupt(), then start B under the same name on the same mark. B passes its cancellation check before interrupting A. A's listener cancels B, but B then creates its handles and can write the mark after its end promise has resolved.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing cancellation check after interrupt dispatch
- confidence: sure

## Interrupting during the seed batch can leave live items on the animator
- where: packages/d3/src/transition.ts:299 (makeStage.schedule)
- scenario: Start a transition that seeds a changed pose. A scene subscriber calls the handle's interrupt() in response to the seed writes. Teardown runs before anything is tracked, then schedule resumes and tracks every item. runItem skips the canceled items, leaving their entries registered.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scheduling continues after reentrant teardown
- confidence: sure

## Interrupting a completed stage is forgotten by subsequently created children
- where: packages/d3/src/transitionProgress.ts:111 (createTransitionProgress.cancel)
- scenario: Await a transition, call its interrupt(), then create and await a child with a pose target. The child still runs because cancel ignores the ended parent and chain checks only canceled. A child that already existed at the time of the same interrupt is stopped.
- evidence: read
- severity: low
- fix: packages/d3/src/transition.ts
- size: function
- cause: child cancellation depends on creation order
- confidence: sure

## Pending delays outlive animator disposal
- where: packages/d3/src/transitionRuns.ts:86 (createItemRuns.launch)
- scenario: Start a delayed exit and dispose its hosted animator before the delay expires. The delay is owned solely by d3, so disposal has no tween to cancel. The d3 item and its removal registration survive disposal, and the timer later attempts to start animation on the disposed host.
- evidence: read
- severity: medium
- fix: packages/d3/src/transition.ts, packages/animator/src/createHostedAnimator.ts
- size: design
- cause: pending work is outside animator teardown
- confidence: sure

## A rolled-back outer batch still cancels the exit it briefly reclaimed
- where: packages/d3/src/bind.ts:94 (d3Bind.join)
- scenario: Start an exit transition for a mark. Inside an outer scene.batch, join data that brings the mark back, then perform an edit that fails and rolls back the outer batch. The mark's rebind is reverted, but the nested join already canceled its exit, so the mark stays in the scene without the removal that was pending before the transaction.
- evidence: read
- severity: medium
- fix: packages/d3/src/pendingRemovals.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: removal cancellation precedes outer transaction commit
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

<!-- done: 9 findings, files read: 15 -->
