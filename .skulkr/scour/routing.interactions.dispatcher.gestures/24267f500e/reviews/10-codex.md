## A subscription that cancels a deferred drag still gets a move after its end
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:53 (onMove)
- scenario: A drag crosses its threshold and the new handle's subscribe callback fires immediately. A dispatcher subscriber calls cancelAll from that notification. The inner action ends with cancel, then the outer move still calls its onMove, allowing the action to recreate preview state after cleanup. Cancellation should prevent delivery of the crossing move.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation checked before subscribing but not after
- confidence: sure

## A release that crosses the drag threshold can leave an action without cleanup
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:65 (onEnd)
- scenario: The first event beyond the threshold is pointerup. Start returns an action that owns a preview and whose onMove throws on the release input. onEnd exits before invoking the inner onEnd, so the action never gets its terminal cleanup call. The inner action should be finalized even when the synthetic crossing move fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release-time move and finalization lack an exception boundary
- confidence: sure

## A nested event can change which view supplies the remaining deps of an outer dispatch
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:207 (createDispatchCore)
- scenario: An immediate action in panel A synchronously dispatches a coordinate-bearing DOM event in panel B and returns 'pass'. The next candidate is ranked for A and receives A's view id, but its camera and selection deps come from B because the shared dep overlay reads the latest routed id. The rest of the outer walk should keep resolving deps for A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-input context closes over a mutable shared route
- confidence: sure

## The dispatch trace hides earlier keymap candidates on a cascaded input
- where: packages/routing/src/interactions/dispatcher/dispatcher.ts:158 (route)
- scenario: An open cascading keymap binds a key to an action whose enabled gate refuses it, and an ambient action then handles the key. The trace shows the ambient winner and omits the keymap match and its refusal. A record documented to contain every matched binding should show both attempts.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
- size: design
- cause: trace serialization uses only the final pass
- confidence: sure

## A drag can start its deferred action twice when start dispatches another move
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:38 (begin)
- scenario: A thresholded action's start synchronously asks the host to replay the held pointer after it adjusts scrolling. The replay is still past the threshold and reaches the same wrapper before inner has been assigned. It starts the action again, and the outer call overwrites the nested handle, which misses cleanup. A pending start should guard against a second start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no in-progress state for start
- confidence: sure

## A throwing deferred subscription leaves an active action disconnected from redraws
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:55 (onMove)
- scenario: A drag crosses its threshold and the action returns a handle whose subscribe throws. The crossing move is dropped, but the wrapper keeps the inner handle. Later moves run without ever retrying or attaching its subscription. An ordinary start with the same handle logs the failure and cancels it, so the threshold changes whether a failed subscription leaves an action running.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: deferred subscription bypasses the normal start failure path
- confidence: sure

## A pointer release can leave a drag in flight when the coordinate mapper throws
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:80 (endGesture)
- scenario: A host's client-to-local mapping depends on a camera or element that disappears between a move and pointerup. When the mapping throws while constructing the release context, the release exits before taking the handle out of flight or calling onEnd. The pointer session has already dropped the release, so the preview can remain until another event explicitly clears it. Terminal cleanup should still run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallible end-context construction precedes gesture removal
- confidence: sure

## A failed outer start erases the active replacement drag's origin and trail
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:295 (invokeAction)
- scenario: An action's start cancels the dispatcher, opens a replacement drag in the same pointer slot through a nested dispatch, then throws. The catch unconditionally drops the slot's gesture facts, so the replacement remains in flight but its next move has zero delta and no trail or modifier roles. The failing start should clear only its own facts.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureFacts.ts
- size: function
- cause: failure cleanup keys facts by slot without checking ownership
- confidence: sure

## A hand-off can commit a replacement drag opened by the passing action's cleanup
- where: packages/routing/src/interactions/dispatcher/handOff.ts:22 (handOff)
- scenario: A passing handle's cancel callback opens a new drag for the same pointer through nested dispatch. The hand-off checks only for cancelAll and still replays the old press. If an ongoing fallback wins, its start path commits the newly opened drag before starting its own handle. The old hand-off should stop when the slot already has a replacement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hand-off checks bulk teardown but misses same-slot replacement
- confidence: sure

## The synthetic move on a threshold-crossing release omits its own point from the drag trail
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:66 (onEnd)
- scenario: A path action uses drag.points to construct its path. The pointer opens a deferred drag, moves below the action's threshold, then releases beyond it without another move. The action sees the release in drag.current on its synthetic first move but sees a trail stopping before the release, so the resulting path can miss the last segment. Feeding the same point as a pointermove before release includes it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureRun.ts, packages/routing/src/interactions/dispatcher/gestureFacts.ts
- size: function
- cause: forwarding a release as a move bypasses trail sampling
- confidence: sure

## A throwing subscription can terminate the same handle twice
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:329 (invokeAction)
- scenario: A handle's subscribe immediately notifies, a dispatcher subscriber calls cancelAll, and subscribe then throws. The nested cancel has already called onEnd, but the outer catch calls it again. A handle that rolls back or releases resources on end receives a duplicate terminal call despite the exactly-once contract.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: function
- cause: subscription exception loses whether the handle already ended
- confidence: sure

## A drag that started before view routing was enabled can release on the wrong dispatcher
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:192 (resolverFor)
- scenario: A press starts a drag on the root while the host supplies no views. The host adds a panel and resolver before release. Because routeDown recorded no entry for the pointer, routeAt now consults the new resolver and can send the release to that panel's dispatcher, leaving the root drag in flight. The press should pin the root even when there was no resolver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no stored distinction between an unpinned pointer and a press pinned without a resolver
- confidence: sure

## A one-shot input can leave an ongoing handle open after the input is over
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:270 (invokeAction)
- scenario: An ongoing action is bound to a click or a keystroke and returns a handle with cleanup. The dispatcher opens ongoing-click or ongoing-key, but pointerup and held-key release end different slots. The action stays active until a later matching input happens to replace it or cancelAll runs. A one-shot input needs immediate completion or a binding rejection.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/invokerFit.ts
- size: function
- cause: invoker admission permits an ongoing handle on input with no terminal event
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts
<!-- done: 13 findings, files read: 12 -->
