## An explicitly modal native dialog can pass keys and paste to the background
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:62 (inModalOver)
- scenario: A host opens a native dialog with show() and manages modality itself with a focus trap and inert background, declaring aria-modal="true" on the dialog. With no redundant role attribute, its implicit dialog role fails the ARIA selector and it fails :modal. Focus on a dialog button leaves the background canvas eligible to consume a key or paste that the modal owns.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: implicit dialog role excluded from ARIA modality test
- confidence: sure

## Over bindings follow the captured pointer's press view
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:70 (followPointer)
- scenario: Start a drag in view A, hold a key with an over binding, and drag across view B within the same surface. trackPointerOver calls cross on the move, but routeAt with the pressed pointer ID keeps returning the pinned view A. The held over binding stays active in A instead of releasing there and pressing in B as cross promises.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: hover routing uses the drag's pinned resolver entry
- confidence: sure

## A named native menu can miss its secondary release when the coordinates differ
- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:53 (nativeMenus)
- scenario: A browser reports the native menu after a claimed secondary release and identifies the same pointer, but reports the menu at the press position after a small motion before release. The coordinate check rejects it even within the release window. For a release that stayed under the drag threshold, the pointer recognizer has already sent the context menu and the native channel dispatches another one.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: positional fallback also applied to identified pointer
- confidence: likely

## A long-press timer leaves subsequent keyboard and paste input routed to its press view
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:138 (holdClock)
- scenario: Hold a finger in view A and move a mouse across view B, as in the long-press view tests. When the timer fires it correctly dispatches the hold in A but leaves the shared routed view at A. Paste, or a key dispatched without pointer-over reach, then uses A's dispatcher even though the mouse's last route was B. The timer needs to restore the route that was current when it fired.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: timer changes shared routing without restoring it
- confidence: sure

## Native hold handling also leaves the press view selected
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:377 (pointerInput)
- scenario: With a pending touch hold in A and a mouse that has since moved over B, the platform sends a contextmenu for the touch. takeNativeHold switches to A, the recognizer fires, and contextMenuInput returns early. A subsequent paste gets A instead of the saved B route even though neither pointer has moved since the menu.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: native hold dispatch changes shared routing without restoring it
- confidence: sure

## A missing WebKit gesture end can suppress later Ctrl-wheel input indefinitely
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:96 (webkitPinchInput)
- scenario: Safari drops gestureend after a claimed trackpad pinch without blurring the window, or a focused widget stops that end from bubbling to the surface. An ordinary subsequent Ctrl-wheel over a surface in the same document is swallowed by wheelInput. The halted state has a recency limit, but an uninterrupted claimed state stays live until another gesture starts, blur arrives, or the surface detaches.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: claimed gesture lifetime depends on receiving its end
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

<!-- done: 6 findings, files read: 11 -->
