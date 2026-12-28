## A drag watch can cancel the dispatcher and still leave the canceled drag in flight
- where: packages/routing/src/interactions/dispatcher/startGesture.ts:99 (startGesture)
- scenario: A drag action's documented press-time watch or its initial sampled callback switches tools and calls cancelAll. The dispatcher samples run.endings after opening the watch, then starts the outgoing drag and installs its handle. Cancellation during start itself is detected, and cancellation during the preceding watch should be detected too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown counter captured after a user callback
- confidence: sure

## Ongoing bindings that differ in their passed options can be skipped after a decline
- where: packages/routing/src/interactions/dispatcher/walk.ts:201 (invocationOf)
- scenario: Two matching bindings target the same ongoing action with the same params and different documented binding IDs. The action's start examines opts.id and returns an empty handle for the first ID. The second binding arrives with different options the action can read, but the memo treats it as a repeat and skips the start that would take the drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: memo compares only an allowlist of the options passed to start
- confidence: sure

## A removal-only preview is treated as an empty ongoing handle
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:177 (isEmptyOngoingHandle)
- scenario: An ongoing action opens a held preview that only hides nodes, returning the documented OngoingHandle.previewRemoves callback. The canvas reads that callback from handles in flight, but the dispatcher drops the handle as empty and falls through, so the nodes stay visible.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty-handle check omits previewRemoves
- confidence: sure

## A shadowed offhand binding can report disabled solely because its params are static
- where: packages/routing/src/interactions/dispatcher/walk.ts:246 (walk)
- scenario: A view-specific Space keyHeld action wins ahead of a matching Space offhand binding for a tool barred by the current mode. Default resolveAll reports the lower binding disabled with reason mode when capabilities are in a static params object, as buildToolOffhandBindings produces. The same params returned by a thunk yield shadowed. The default verdict for the unasked lower candidate should be shadowed in both cases.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mode rejection precedes the shadowed check for static params
- confidence: sure

## A surface replaced by a child commit keeps listeners on the discarded element
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:230 (useElementSwaps)
- scenario: A parent calls useGestureDispatcher and passes its stable canvasRef to a child that conditionally replaces or removes its surface using local state. React updates the ref without rendering the parent. The parent's effect never sees the swap, so the new surface gets no pointer listeners and the old listener set and key lease survive until a parent update or teardown.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts, packages/routing/src/interactions/dispatcher/useKeyLease.ts
- size: design
- cause: ref changes are observed only on dispatcher host renders
- confidence: sure

## A UI begin can return an inactive control after a dispatcher subscriber supersedes it
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:141 (createUiOngoing)
- scenario: A dispatcher subscriber observes the just-opened slider handle during notify and synchronously begins the same action on a different control. The second begin commits and replaces the first, but the first begin still returns a control wrapping its ended handle. The documented superseded begin result is null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ownership checked before the final synchronous notification
- confidence: sure

## Escape closes an open keymap if cancellation leaves another gesture in flight
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:128 (routeThroughKeymap)
- scenario: With a tapped keymap open, a canvas has both a drag and an independent UI scrub. Its outside Escape binding calls cancelAll with keepUi true, ending the drag while leaving the scrub. The router sees that the dispatcher is still busy and closes the keymap on the same keystroke. The Escape that canceled the drag should be spent, leaving the keymap for a later Escape.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatcher.ts, packages/routing/src/interactions/dispatcher/predict.ts
- size: design
- cause: tests whether all gestures disappeared instead of whether Escape ended a gesture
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
