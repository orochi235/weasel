## A removal-only preview is discarded as an empty handle
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:177 (isEmptyOngoingHandle)
- scenario: An ongoing action returns only the documented `previewRemoves: () => [nodeId]` hook to hide a node during a held press. The dispatcher lets the next binding take the press and never publishes the removal preview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing previewRemoves in the engagement field list
- confidence: sure

## A press watch can cancel the dispatcher and still leave a new drag running
- where: packages/routing/src/interactions/dispatcher/startGesture.ts:99 (startGesture)
- scenario: A binding's documented drag watch calls `cancelAll('cancel')` during its initial `sampled` callback, such as in response to a tool switch. The dispatcher captures the teardown counter after that callback, then starts and opens a drag even though the callback canceled every gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown baseline captured after the watch callback
- confidence: sure

## Ended UI controls retain their one-shot listeners
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:132 (createUiOngoing)
- scenario: A slider keeps its last returned control to inspect `active` and registers `onEnded` callbacks that capture view state. The callbacks run at end, but retaining the ended control retains every callback and its captured state for the lifetime of that control.
- evidence: read
- severity: low
- fix:
- size: function
- cause: end notification emits without releasing its listener table
- confidence: sure

## A declined held-key action drops the outside binding for the same keystroke
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:146 (routeThroughKeymap)
- scenario: A cascading keymap binds the held form of Space to a temporary tool whose gate passes but whose start returns an empty handle. An outside action binds the ordinary key form of Space. The ordinary key pass is withheld based on the held form's prediction. When the held action actually declines, only the held event cascades. The outside ordinary key action never gets the keystroke.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keystroke.ts
- size: design
- cause: the ordinary key is withheld before the held invocation has accepted it
- confidence: sure

## A child-only canvas replacement leaves input attached to the detached element
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:230 (useElementSwaps)
- scenario: A parent mounts the dispatcher and passes its surface ref to a child, which replaces its canvas with a different keyed canvas on a local state update. React updates the ref during the child's commit without rendering the parent. The parent's effect never checks that commit, leaving the old listeners installed and the new canvas without pointer input until another parent render.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
- size: design
- cause: element swaps are observed only by commits that render the dispatcher hook
- confidence: sure

## A tool switch misses drags held by a view that has just closed
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:136 (useDispatcherIn)
- scenario: Begin an ongoing drag in an inset view, then remove that view from the resolver's live targets and switch tools while the pointer is still down. The listener tracker still knows the removed dispatcher's drag, but the tool switch only cancels current targets. The removed view's handle remains in flight and can retain previews or other gesture state until listener teardown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/trackDispatchers.ts
- size: design
- cause: tool-switch cancellation uses live targets rather than the dispatchers that still hold gestures
- confidence: sure

## Removing a canvas drops the shared registry's keys from a canvasless dispatcher
- where: packages/routing/src/interactions/dispatcher/useKeyLease.ts:8 (dropUnlessSurfaced)
- scenario: Mount a keyboard-only dispatcher with `canvasRef.current` null and `claimKeys: true` on the same registry as a canvas. Remove the canvas while leaving the keyboard-only dispatcher mounted. The last canvas lease drops keyboard ownership, and the canvasless dispatcher's unchanged claim effect does not reacquire it. Its claimed shortcuts stop working.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: function
- cause: a surface is required to keep any keyboard lease even when a dispatcher claims keys without one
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

<!-- done: 7 findings, files read: 21 -->
