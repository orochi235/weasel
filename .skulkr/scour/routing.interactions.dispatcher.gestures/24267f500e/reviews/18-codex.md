## A wheel can give the keys to the wrong dispatcher on a shared surface
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:351 (activateHandled)
- scenario: Attach two keyboard-enabled dispatchers to one element with different action scopes. Disable the wheel channel on the first, then let the second handle a wheel. Its initial activate call records the element in KEYED and gives its own scope the keys. activateHandled sees the same element and returns before calling the first attached keyboard-enabled dispatcher's key taker, so the next keystroke goes to the second scope even though the wheel ownership rule gives it to the first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key recipient tracked by element alone
- confidence: sure

## A reentrant coordinate mapping can end a replacement drag or consume its release without ending the original correctly
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:68 (endGesture)
- scenario: A host's client-to-local mapper synchronously cancels the dispatcher while mapping a pointerup, for example when its view is removed. endGesture reads the old record, calls the mapper, then takes the slot by id. With no replacement it passes undefined to runOnEnd and logs an onEnd error. If the callback starts a fresh drag on the same pointer, the old release commits that replacement with the old drag's context. The original release should apply only to the record it began ending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot taken after host callbacks without checking record identity
- confidence: sure

## A drag-watch callback can redirect the current move or release to a replacement drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:24 (pumpDrag)
- scenario: A custom DragWatch.sampled observes the final point and cancels the drag, then synchronously dispatches a new press for that pointer. sampleRelease calls the watch, but pumpDrag checks the current slot's threshold and can commit the replacement on the old pointerup. On a move the same sequence sends the old sample to the replacement and can pass that replacement on. After sampling, the outer event should still belong to the record it sampled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: watch callback can replace the slot before the pump reads it again
- confidence: sure

## Removing a view leaves its pointer drag in flight after release
- where: packages/routing/src/interactions/dispatcher/dispatchCore.ts:251 (createDispatchCore, targetOf)
- scenario: Start a drag in a panel with its own dispatcher, then close the panel while the pointer is still held. The next routeAt resolves to the root, either in the view resolver or through targetOf. The pointer channel sends the release to the root dispatcher and routeRelease only clears the resolver pin. The panel's handle stays in flight in the outgoing dispatcher kept by trackDispatchers. It should receive an ending when its view goes away or when the pointer releases. Reusing the same view id with a new dispatcher has the same problem.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: pointer pin remembers the resolver but lacks the dispatcher that opened the gesture
- confidence: sure

## An end-only drag loses its last measured screen delta when the surface flattens
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:108 (feedMove)
- scenario: An ongoing action uses onEnd to commit a viewport change and has no onMove preview. Move it on a surface where clientToLocal supplies a scale, then let the surface flatten before release so the mapping returns null. Each move was sampled but feedMove returned before measuring it. The ending has no cached screenDelta to use, although DispatcherContext.toLocal documents that the delta stays as it last was when the mapping returns null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measuring screen travel is conditional on the handle having a move callback
- confidence: sure

## A three-finger gesture is predicted with the two-finger gesture still engaged
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:180 (pumpGesture)
- scenario: A two-finger action is in flight and a three-finger binding requires the initial phase of the channel that owns it. When the third finger lands, explain and resolveOnly rank the input with the two-finger handle still engaged. Dispatch cancels that handle before ranking the same input, so the three-finger action fires. Prediction should account for the handle that dispatch drops before matching.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: design
- cause: pre-ranking multitouch cancellation is omitted from the predicted routing state
- confidence: sure

## A held binding can consume a key repeat in a text field without opting in
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:120 (reaches)
- scenario: A held-key binding without inFields starts outside a text field. Focus moves into a text field while the key is held, for example because the action opens and focuses an input. When a repeat of an admitted field chord arrives, the keyboard channel checks quietRepeat before setting field, and heldAgain only checks held and over even when given field directly. The binding consumes the repeat and prevents the field's default action. The field restriction should apply to the repeat while the original keyup should still end the handle.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/inFlightGestures.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: design
- cause: held-gesture reach omits inFields and the repeat shortcut omits the editable target
- confidence: sure

## A replacement handle can hear a wheel it was opened during
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:189 (claimWheel)
- scenario: A drag action returns the same handle object each time it starts, for example when its callbacks read and update state owned by the action. A newer held-key handle sees a wheel, replaces the drag by dispatching another press in the same pointer slot, and returns false. The wheel walk finds the original object at the original id and calls its hook with the replacement record, even though that gesture was absent when the wheel arrived. The replacement should first hear the next wheel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the wheel snapshot identifies a gesture by handle object instead of its record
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

<!-- done: 8 findings, files read: 14 -->
