## A canvasless dispatcher misses a modal whose surrounding page is hidden across a shadow boundary
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:33 (hiddenOutside)
- scenario: Focus a button in a role="dialog" inside an open shadow root, with no aria-modal and an inert page sibling beside the host. A canvasless page shortcut dispatcher should yield because all content outside the dialog is inert. The focus helper finds the button and the modal walk finds the dialog, but hiddenOutside stops at the shadow root boundary and never sees the inert sibling. If the dialog is the shadow root's sole element, the outside count is zero and the shortcut still runs.
- evidence: read
- severity: medium
- size: function
- cause: outside hiding scan uses parentElement
- confidence: sure

## An over-held shortcut cannot resume after crossing a view that declines it
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:104 (cross)
- scenario: Hold Space over a view that starts an over-only temporary hand action. Keep Space down, move into a view with no matching binding, then move back. The first crossing releases the action and the second crossing returns immediately because held is empty. The physical key is still in down, so the hand action should resume on reentering its view just as it does when the pointer leaves and reenters the canvas.
- evidence: read
- severity: medium
- size: function
- cause: crossing only retries currently owned keys
- confidence: sure

## A second blur lets a halted Safari pinch drive wheel zoom again
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:90 (halt)
- scenario: Start a claimed Safari trackpad pinch, lose window focus, regain it, and lose it again before the native gesture ends. The second blur overwrites the halted stream's claimed flag with the already-reset pinchLive value. Continued gesturechange events no longer refresh suppression or prevent default, and the paired Ctrl-wheel stream can drive the canvas again even while changes continue arriving.
- evidence: read
- severity: low
- size: line
- cause: repeated halt discards stream ownership
- confidence: sure

## A different pointer can consume a secondary release's native menu suppression
- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:44 (nativeMenus)
- scenario: On a browser that dispatches the secondary native menu after release, release a claimed secondary pointer, then receive a named contextmenu from a different pointer at the same coordinates within the release window. Held menus check the named pointer, but release matching dropped its ID, so the other pointer's menu is suppressed and the pending release is consumed.
- evidence: read
- severity: low
- size: function
- cause: release record omits pointer identity
- confidence: sure

## A throwing release handler leaves the pointer's view pinned
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:306 (onUp)
- scenario: Release a drag in a canvas view whose action throws from its end callback, or release an ordinary click whose onClick observer throws. The pointer session has already torn itself down and onUp has removed it from sessions. The exception skips routeRelease, leaving both the dispatch core's resolver entry and the resolver's pointer pin alive. Later hover for that pointer can keep resolving to the old view, and disposal has no session entry with which to release the pin.
- evidence: read
- severity: medium
- size: function
- cause: view cleanup follows user callbacks without finally
- confidence: sure

## Capture-phase wheel dispatch runs after an ancestor consumes the wheel
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput capture)
- scenario: An embedding surface handles a wheel in an ancestor capture listener and calls preventDefault while leaving propagation intact. A wheel over the canvas still runs its pan or zoom binding. The same canceled event reaching this wheel channel through its nested-surface bubble path is skipped.
- evidence: read
- severity: low
- size: line
- cause: capture path ignores defaultPrevented
- confidence: sure

## Files read
packages/routing/src/interactions/dispatcher/channels/keystroke.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts
packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts
<!-- done: 6 findings, files read: 11 -->
