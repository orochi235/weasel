## A newly installed double-click observer can claim a native event it never observed

- where: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts:8 (nativeDoubleClicks)
- scenario: An immediate double-click action synchronously installs an onDoubleClick observer and passes the gesture on, with no later binding handling it. The recognizer already called the observer slot while it was empty, but the later observer lookup marks the browser's dblclick handled. A parent that honors defaultPrevented then skips its own double-click behavior.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: observer presence sampled after dispatch
- confidence: sure

## An unidentified native hold can miss the touch that opened it

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:375 (takeNativeHold)
- scenario: With gestures.tapPx set below gestures.dragPx, hold a finger and move it more than tapPx but less than dragPx. The recognizer keeps the hold armed. If a browser reports the native context menu as a MouseEvent at the original press coordinates, the lookup uses the last moved sample, misses the armed hold, and lets the contextmenu channel dispatch separately from the pending long-press timer.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
- size: function
- cause: native hold matching uses the last pointer location rather than the hold origin
- confidence: likely

## A nested wheel can be offered to the outer dispatcher twice

- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:65 (wheelInput)
- scenario: The outer dispatcher has wheelFirst enabled at capture. Its wheel action changes the state behind wheelFirst and passes the event on. The nested surface leaves it unhandled. With wheelFirst now false, the outer bubble listener offers the same wheel again. The per-wheel priority choice should survive through both phases, and the outer dispatcher should get one offer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: priority recomputed in both event phases
- confidence: sure

## A host-handled WebKit pinch also drives nested routing bindings

- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:106 (onGestureStart)
- scenario: A child widget uses native gesturestart and gesturechange listeners to implement its own pinch and calls preventDefault on both. Its events bubble to a Weasel surface with a pinch binding. The surface only checks Weasel's private event marker, claims the already-handled start, and dispatches the changes too. The outer surface should leave a pinch already handled by the child to that child.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: native event cancellation omitted from ownership checks
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/pressClaims.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 4 findings, files read: 11 -->
