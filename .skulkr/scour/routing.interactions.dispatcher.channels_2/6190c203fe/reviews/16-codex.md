## A same-surface paste relay can send clipboard data to the wrong view

- where: packages/routing/src/interactions/dispatcher/channels/paste.ts:37 (pasteInput.take)
- scenario: Mount a wheel-and-keyboard dispatcher and an ingest-only peer on the same element with root and panel view records. Move over the root, wheel over the panel (which only the first dispatcher listens to), and paste. The keyboard holder last resolved the panel, but its relay supplies only the clipboard event, so the ingest peer dispatches using its own last route, the root. The peer should receive the paste in the view selected by the input surface handing it off.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: paste handoff omits the routed view
- confidence: sure

## An outer unrestricted pinch binding starves an inner directional binding

- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:183 (onGestureStart)
- scenario: Nest a surface with an outward pinch binding inside one with an unrestricted pinch binding. Start inside and pinch outward. The inner surface holds the start from the page without claiming it. The outer surface claims the unit-scale start, then the inner surface rejects the first outward change in elsewhere(). The inner binding should get first refusal on the outward change, as it does when the outer binding is also directional.
- evidence: read
- severity: medium
- size: function
- cause: outer surface claims a directionless probe before inner dispatch
- confidence: sure

## A removed view's multitouch handle can receive coordinates from a different view

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:198 (createRecognizer)
- scenario: Open a two-finger gesture in an offset panel and remove that panel's view record while its dispatcher still holds the gesture. On the next finger move, inSavedView reports the route closed, but the toSurface callback still projects the centroid through the current route, typically the root. touchView then sends those coordinates to the old panel handle. A handle interpreting centroids in panel-local coordinates sees a jump by the old panel offset.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/touchView.ts
- size: design
- cause: closed-route geometry falls through to the current mapping
- confidence: sure

## A held key can end with the replacement view's context

- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:34 (releaseIn)
- scenario: Start a keyHeld binding in a panel, then replace its dispatcher under the same view id while the key remains down. Tracking keeps the old dispatcher with its open handle. On keyup, releaseIn sends the event to that dispatcher but builds the context through the replacement view record. If the panel was removed outright, the old handle sees the root view id instead of the panel id. The release must preserve the opening view's identity.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: release pins the dispatcher but resolves the context from a live id
- confidence: sure

## Replaying a held move changes where the next paste goes

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:405 (pointerInput)
- scenario: Hold a pen drag in the panel, then move a mouse over the root. Press Shift without moving either pointer, then paste. modifiersChanged replays the pen move and leaves the shared core routed to the panel, so paste runs there even though the last coordinate-bearing input was the mouse move in the root. A heldPointer.repeat() after scrolling has the same effect.
- evidence: read
- severity: medium
- size: function
- cause: temporary replay route is left installed
- confidence: sure

## Rebinding the same surface loses the claim on a pending native double-click

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:311 (pointerInput)
- scenario: An onDoubleClick observer synchronously changes the keyboard channel with React flushSync while retaining the same surface. The hook tears down and reattaches the listeners during the synthesized double-click. nativeDoubleClicks records the claim on the old listener set, so the browser's following dblclick reaches the new listener unprevented and a parent handler can open or toggle again.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: native double-click claim lives only for one listener set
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
<!-- done: 6 findings, files read: 11 -->
