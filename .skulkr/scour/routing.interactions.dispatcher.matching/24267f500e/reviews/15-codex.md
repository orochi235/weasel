## Cancel-all during a drag watch still lets the drag start
- where: packages/routing/src/interactions/dispatcher/startGesture.ts:99 (startGesture)
- scenario: An invoker's synchronous drag watch or its initial sampled callback triggers a dispatcher cancellation. Cancellation completes before startGesture snapshots the endings counter, so it calls start and can install a fresh handle for the canceled press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation snapshot taken after the first invoker callbacks
- confidence: sure

## Removal-only previews are treated as refusals
- where: packages/routing/src/interactions/dispatcher/inFlightGestures.ts:177 (isEmptyOngoingHandle)
- scenario: An ongoing action supplies a preview that only hides a node using the documented previewRemoves callback. The canvas reads that callback on in-flight handles, but the dispatcher treats this handle as empty and falls through. The removal is never previewed. The same handle is also refused when opened from a UI control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: engaging handle fields omit previewRemoves
- confidence: sure

## A UI begin can return a control that was already superseded
- where: packages/routing/src/interactions/dispatcher/uiOngoing.ts:141 (createUiOngoing.begin)
- scenario: A dispatcher subscriber observes the first UI handle opening and synchronously begins the same action again with new params. The nested begin commits the first handle and installs its replacement. The outer begin then returns the ended control despite the API promising null when a later begin supplants it during startup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ownership checked before the final synchronous notification
- confidence: sure

## Replacing the view set can leave dispatcher subscriptions stale
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:280 (useDispatchersChanged)
- scenario: A host supplies views with fixed targets and omits the optional subscribe callback. On rerender it replaces views with a new set containing another dispatcher while the root dispatcher stays the same. The hook announces no change, so trackDispatchers watches the old list until a surface event. An ongoing preview started by a UI control on the newly installed view can change without requesting a redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: change notification keyed on the subscription function and root dispatcher alone
- confidence: sure

## Switching tools leaves a removed view's drag in flight
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:136 (useDispatcherIn)
- scenario: Start a drag in a subview, remove its target record while the pointer is held, then switch tools. Input tracking still knows which dispatcher holds the outgoing gesture, but the tool switch cancels only the current target list. The removed view's handle survives the switch, and a release routed with that view missing falls back to the root dispatcher.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/trackDispatchers.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: tool switch bypasses the tracked set of in-flight dispatchers
- confidence: sure

## A trackpad pinch leaves a tapped keymap open
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:41 (routeThroughKeymap)
- scenario: Tap a keymap leader, then zoom with Safari's trackpad pinch and the default viewport pinch binding. The zoom runs outside the keymap, but pinch is absent from the strokes that consume a tap, so the following input still lands in the keymap. The documented exception is for wheel, while an unbound pointer gesture consumes the tap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: settled stroke list omits the pinch event
- confidence: likely

## A keymap click binding also suppresses eager press bindings
- where: packages/routing/src/interactions/dispatcher/keymapRoute.ts:163 (routeThroughKeymap)
- scenario: Open a keymap that binds a click over a surface with an immediate pointerDown binding. The recognizer dispatches stage 'press' as soon as the button goes down, but the keymap returns early because it could match the future click. The immediate press binding never runs, even if the user moves too far to click. The reservation is documented to keep the buffered drag from starting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click reservation ignores the eager versus buffered press stage
- confidence: sure

## claimKeys can take the keyboard before the canvas exists
- where: packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx:142 (useDispatcherIn)
- scenario: A second canvas host mounts with claimKeys while its canvas is conditionally absent. Its mount effect moves the registry to the end of the page's key order, and useKeyLease does not check for absence at swaps zero. The visible canvas that previously held the keys stops seeing its ordinary shortcuts even though the other canvas has never attached.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useKeyLease.ts
- size: function
- cause: mount-time keyboard activation ignores surface presence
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

<!-- done: 8 findings, files read: 21 -->
