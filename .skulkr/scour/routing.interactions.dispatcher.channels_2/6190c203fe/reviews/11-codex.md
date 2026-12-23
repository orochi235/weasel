## Over-key bindings stay on the press view while a captured pointer crosses a view boundary
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:70 (followPointer)
- scenario: In a workspace with two views, hold an over-only shortcut in A and drag from A into B while the pointer is captured by the shared surface. The crossing check passes the held pointer's ID to routeAt, so the view resolver returns its press pin in A and the shortcut never transfers to B. The over binding should follow the pointer into B while the drag stays pinned to A.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: hover routing consults the drag's press pin
- confidence: sure

## A long-press timer leaves later page input routed to its press view
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:138 (holdClock)
- scenario: Hold a pen in view A, then move a mouse over view B before the long-press timer fires. The mouse move routes the dispatcher to B. The timer correctly runs the hold in A but leaves A as the active route after it returns. Paste while the surface still holds the keys and before either pointer moves again. The paste channel dispatches against A's target and bindings instead of the B route it had before the timer ran. This also happens when no binding handles the long press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary hold routing lacks restoration
- confidence: sure

## A pending hold changes the route even when a native menu names another pointer
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:377 (takeNativeHold)
- scenario: Hold a pen in view A and use a mouse in view B with a secondary press taken for a drag. When the mouse's native contextmenu arrives while the pen timer is pending, menuHeldPointer finds the mouse and routeToPress switches to A before takeHold rejects the mouse. The native secondary-menu check then consumes the event without routing it again. The previously selected B route is lost, so a subsequent paste can use A's dispatcher instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hold route is applied before pointer eligibility and persists after rejection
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

<!-- done: 3 findings, files read: 11 -->
