## A drag watch can redirect the old pointer event into a replacement drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:25 (pumpDrag)
- scenario: An ongoing drag's `watch.sampled` callback cancels the drag and programmatically starts another for the same pointer, for example while changing tools. On move, the old drag receives the sample but the replacement receives the old drag's `onMove`. On release, the replacement can be committed or even started by the old release. The event should stop once the record it sampled leaves the slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot reread after the sampling callback without checking record identity
- confidence: sure

## Recovering an unseen pointer release can start and commit a drag that never began
- where: packages/routing/src/interactions/dispatcher/handOff.ts:32 (pumpDrag)
- scenario: The pointer moves far enough to open a drag slot but stays below the action's own threshold. The button comes up outside the page, and the first buttonless move back is beyond the threshold. The pointer channel sends that point as a `pointerup` with `unseen: true`. The dispatcher leaves the point out of the trail, then uses it to call `start`, `onMove`, and `onEnd('commit')`. An action that moves a preview and commits its position on end can commit the return point. A drag still waiting for its threshold should end without starting.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: threshold check treats recovery coordinates as a measured lift
- confidence: sure

## A deferred drag can deliver a newer move before its threshold-crossing move
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:72 (deferredStart.onMove)
- scenario: A threshold drag begins on the move to x=20. Its returned handle calls `changed()` synchronously while subscribing, and a one-shot dispatcher subscriber dispatches a newer move to x=30. The new move reaches the inner handle immediately because `inner` was assigned before subscription. The outer call then feeds x=20, so a position preview ends up back at x=20 while the trail ends at x=30. The crossing move should be the first move the inner handle hears. The same synchronous subscription-and-dispatch pattern is covered for non-deferred drags in dispatcher.gestureRecord.test.ts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inner move delivery becomes available during subscription setup
- confidence: sure

## Reentrant surface mapping can commit a replacement drag with the old drag's release
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:68 (endGesture)
- scenario: A host's `toLocal` callback detects that its camera has been swapped while mapping a pointerup. It cancels the active drag and dispatches a new pointerdown in the same slot, then returns the mapped point. The original end builds a context from the old drag's facts, takes the replacement out of flight, and hands it the old drag's commit. The replacement should stay in flight until its own release or cancellation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture identity is unchecked across the host mapping callback
- confidence: sure

## An exclusive claim that matched a keymap binding can be reported as matching nothing
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:87 (tellUnhandled)
- scenario: With a keymap open, an affordance's exclusive drag claim matches a binding in the keymap. Its action's enabled gate refuses. The outside pass has bindings but none that match the claim, so it sets `deadClaim`. The dispatcher emits and deduplicates the warning that the claim matched no binding, even though the first pass matched one. The diagnostic should account for every pass that matched the input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: input-wide diagnostic reads only the final pass's matching result
- confidence: sure

## A drag hand-off labels skipped actions as returning empty handles
- where: packages/routing/src/interactions/dispatcher/handOff.ts:64 (handOff)
- scenario: A ranked drag action starts, returns `'pass'` from a move, and would still pass its enabled gate. When the next action takes the drag, the hand-off trace labels the prior action `empty-handle`. Its start was never invoked on this pass. The trace should identify it as an action skipped because it already passed the drag.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/dispatchRecord.ts, packages/routing/src/interactions/dispatcher/walk.ts
- size: design
- cause: hand-off exclusion encoded as an invoker outcome
- confidence: sure

## A pending root long press can fire on the replacement dispatcher
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:305 (createDispatchCore.restoreRoute)
- scenario: A host presses and holds on the root surface, arming the pointer recognizer's long-press timer, then swaps the hook's `dispatcher` option while the same surface stays mounted. The hook cancels the old dispatcher, but the hold timer still has its saved route. The restore check accepts every root route, so the timer can fire a binding on the replacement dispatcher, which never saw the press. The root surface stays mounted, but restoring this saved input also needs to verify the dispatcher that received it, as it does for named views.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dispatcher identity omitted when restoring a root route
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/firstSeen.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRecord.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 7 findings, files read: 14 -->
