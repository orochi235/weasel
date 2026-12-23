## Over-only held keys stay in the press view during a drag across views
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:70 (followPointer)
- scenario: Hold an over-only key in CanvasView A, press and drag inside the surface into CanvasView B, with the key bound in both views. The pointer move reaches cross, but route passes the pressed pointer's ID to the CanvasView resolver, which returns its pinned press view A. The over interaction stays active in A instead of releasing there and starting under the pointer in B as cross promises.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: hover routing uses the gesture's press pin
- confidence: sure

## A modeless native dialog marked aria-modal does not shield the canvas behind it
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:58 (inModalOver)
- scenario: An embedder shows a native dialog with show(), marks it aria-modal="true", and implements focus containment and background hiding itself. With focus on a button in the dialog, a canvas behind it can still consume a page-level shortcut or paste. The native element enters the walk but only passes the :modal test or the explicit role selector, so its implicit dialog role never qualifies for the ARIA modal checks.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: ARIA modal checks require an explicit role
- confidence: sure

## A pinch action that synchronously removes its surface can reclaim document ownership after teardown
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:140 (onGestureChange)
- scenario: A pinch binding synchronously closes its own nested surface on a gesturechange, for example through a React flushSync update. Detaching its listeners calls release and drops the owner. When dispatch returns handled, the removed surface reinstalls its live callback as document owner. The outer surface cannot continue the gesture, and Ctrl-wheel can remain suppressed even after the physical gesture ends because the removed surface no longer hears gestureend.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: ownership installed after reentrant teardown
- confidence: sure

## A post-release context menu with the right pointer ID can be treated as a fresh menu
- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:53 (nativeMenus.take)
- scenario: An owned secondary press releases over a fractional CSS-pixel position and the browser names the same pointer in its post-release contextmenu but reports rounded mouse coordinates. The channel consumes the pending record and rejects the event on exact coordinate equality, so contextMenuInput dispatches it again after a stationary press or opens a menu after an owned drag. A named, timely event can be correlated by pointer ID, with coordinate matching reserved for the unnamed fallback.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: exact coordinate fallback applied to identified events
- confidence: likely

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
