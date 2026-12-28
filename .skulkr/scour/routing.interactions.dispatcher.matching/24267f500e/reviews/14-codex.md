## A drag watch can cancel the dispatcher and still leave a drag running
- where: packages/routing/src/interactions/dispatcher/startGesture.ts:99 (startGesture)
- scenario: A custom drag watch calls cancelAll from watch or its initial sampled callback, for example when the initial sample invalidates an active editing mode. The dispatcher captures the cancellation counter after that callback and subsequently starts and stores the drag. The callback's cancellation should spend the pending press, as cancellation from start does.
- evidence: read
- severity: medium
- fix: startGesture.ts
- size: function
- cause: cancellation counter captured after user callbacks
- confidence: sure

## An empty surface can claim the keyboard and retain it
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: With two registries, press canvas A, then mount an enabled SceneCanvas host with claimKeys on registry B while its element is absent. B activates and takes the keys even though it has no surface. The lease's initial swap count is zero, so its empty-surface effect leaves B holding keys and A loses its shortcuts until another activation.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useKeyLease.ts
- size: function
- cause: unconditional initial key claim
- confidence: likely

## A click can leave the old tapped keymap open underneath the one it opens
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:171 (routeThroughKeymap)
- scenario: A tapped keymap does not bind a click. An outside click action opens a different keymap that binds double-click at that location. The double-click reservation runs after this action and checks the newly opened keymap. It skips settling the old tapped keymap, which remains under the new one instead of closing as it does when the new keymap lacks that binding.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/predict.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: function
- cause: double-click reservation reads the changed keymap stack
- confidence: sure

## Ended UI controls keep every end listener
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:129 (createUiOngoing)
- scenario: Keep a scrub control to inspect its active flag after ending it and register callbacks that close over UI state through onEnded. The control still retains its emitter and every callback after they have fired. The callbacks have no unsubscribe and will never be called again, so keeping the inactive control keeps their captured state alive.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/uiOngoing.ts
- size: function
- cause: one-shot notification uses a persistent listener table
- confidence: sure

## Removal-only previews are discarded as empty handles
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:177 (isEmptyOngoingHandle)
- scenario: An ongoing action returns only previewRemoves, using the documented OngoingHandle hook to hide a node while the input is held. The dispatcher treats the handle as a runtime decline and never exposes it to publishPreviews, which already reads previewRemoves from live handles.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/inFlightGestures.ts
- size: line
- cause: missing preview callback in the engagement list
- confidence: sure

## Lifting a finger resets the multitouch action's ending geometry
- where: packages/routing/src/interactions/dispatcher/invocationCtx.ts:110 (multiTouchOf)
- scenario: Pinch around a point away from the view origin and release a finger. The pointer recognizer sends an end marker with no centroid or spread. An action that commits its final pinch in onEnd gets centroid (0, 0), spread 1, and no pinch object, even though its latest move had measured geometry. The end should preserve the last measured geometry.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureFacts.ts, packages/routing/src/interactions/dispatcher/gestureRun.ts
- size: function
- cause: geometry-free end marker uses initialization defaults
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/inFlightGestures.ts
packages/routing/src/interactions/dispatcher/inputFacts.ts
packages/routing/src/interactions/dispatcher/invocationCtx.ts
packages/routing/src/interactions/dispatcher/invokerFit.ts
packages/routing/src/interactions/dispatcher/keymapRoute.ts
packages/routing/src/interactions/dispatcher/longPressState.ts
packages/routing/src/interactions/dispatcher/matcher.ts
packages/routing/src/interactions/dispatcher/predicates.ts
packages/routing/src/interactions/dispatcher/predict.ts
packages/routing/src/interactions/dispatcher/pressOpens.ts
packages/routing/src/interactions/dispatcher/ranking.ts
packages/routing/src/interactions/dispatcher/startGesture.ts
packages/routing/src/interactions/dispatcher/testing/dispatcherStubs.ts
packages/routing/src/interactions/dispatcher/trackDispatchers.ts
packages/routing/src/interactions/dispatcher/uiOngoing.ts
packages/routing/src/interactions/dispatcher/underPointer.ts
packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
packages/routing/src/interactions/dispatcher/useKeyLease.ts
packages/routing/src/interactions/dispatcher/usePageActions.ts
packages/routing/src/interactions/dispatcher/verdicts.ts
packages/routing/src/interactions/dispatcher/walk.ts

<!-- done: 6 findings, files read: 21 -->
