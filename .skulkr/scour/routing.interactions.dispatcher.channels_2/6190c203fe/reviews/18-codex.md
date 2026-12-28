## Releasing Command ends a held Shift gesture while Shift is still down
- where: packages/routing/src/interactions/dispatcher/channels/keysDown.ts:62 (keysDown.up)
- scenario: On macOS, bind a key-held gesture to Shift. Hold Shift, tap Command, and release Command while Shift remains held. The Command press flagged Shift as possibly missing its keyup, so the Command release ends the Shift gesture and removes Shift from the keys available for pointer arrival, even though that same event has shiftKey set. The gesture should continue until Shift comes up.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
- size: function
- cause: Command recovery ignores the reported state of modifier keys
- confidence: sure

## Rebinding the dispatcher during a handled double click lets the browser's duplicate through
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:311 (pointerInput)
- scenario: A double-click observer synchronously toggles the wheel channel with flushSync while keeping the same canvas and pointer channel. The observer claims the double click on the old listener set. The channel change reattaches input and creates a fresh double-click tracker before the browser sends dblclick. A container that checks defaultPrevented can then act on the same double click. The claim should survive a listener rebind on that canvas.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts, packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: the native double-click claim lives in the listener set that the observer can replace
- confidence: sure

## A parent's unrestricted pinch preempts a child's direction-specific pinch
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:183 (webkitPinchInput.onGestureStart)
- scenario: Nest a trackpad pinch surface with a zoom-in-only binding inside a surface with an unrestricted pinch binding. Start a pinch on the child and zoom in. The child holds gesturestart from browser zoom while waiting for direction, but the parent claims the unit start through its unrestricted binding. The child's first change then exits at elsewhere(), so the parent zooms even in the child's matching direction. The inner surface should get first refusal once direction is known.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/useGestureDispatcher.nested.test.tsx
- size: function
- cause: an ancestor can claim a directionless start while a descendant is waiting for the first change
- confidence: sure

## Replacing the root dispatcher hands an in-progress pinch to its replacement
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:80 (pinchTarget.eventOf)
- scenario: Start a Safari trackpad pinch on a surface with no explicit views. While it is held, replace the supplied dispatcher prop on the same element. The hook cancels the outgoing dispatcher, but the pinch listener survives the swap. restoreRoute accepts the saved root route solely because its id is null, so the next change invokes the new dispatcher's pinch binding mid-stream. A saved route to a replaced non-root dispatcher rejects this sequence. touchView.dispatch also uses this saved-route check and can send a tap or a newly formed finger count to a replacement root.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: line
- cause: saved root routes skip dispatcher identity validation
- confidence: sure

## Releasing a captured pointer leaves an over key in the drag's old view until another move
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:280 (pointerEnding.onUp)
- scenario: On a single element with two views, hold an over key in view A, drag the pointer into view B, and release the pointer there while keeping the key held and the pointer still. The key correctly stays in A during capture. The release removes the pointer pin, but it never triggers the held-key cross check. A newly pressed key now routes to B at that same point, while the already held over gesture remains active in A until another move or keyup.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: pointer release drops the view pin without refreshing over-key routing
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/keystroke.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 5 findings, files read: 11 -->
