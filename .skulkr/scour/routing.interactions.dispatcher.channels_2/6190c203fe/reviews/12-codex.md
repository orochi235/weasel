## An accessibility-hidden canvas loses shortcuts to a modeless dialog
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:27 (hiddenBy)
- scenario: A host puts aria-hidden="true" on the visual canvas and supplies an accessible representation elsewhere. A modeless settings dialog with role="dialog" sits beside the canvas under the same parent. With focus on a button in that dialog, hiddenBy treats the canvas's permanent attribute as evidence that the dialog made the page modal. The canvas's held keyboard shortcuts and paste bindings are blocked even though the settings dialog is modeless.
- evidence: read
- severity: medium
- size: design
- cause: static accessibility hiding mistaken for modal ownership
- confidence: sure

## A WebKit pinch action can leave its removed surface owning the document's pinch stream
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:141 (onGestureChange)
- scenario: A nested surface handles a pinch change with an immediate action that synchronously unmounts that surface, for example through a host's flushSync update. Teardown calls release and drops ownership. The still-running change handler then reinstates that surface as owner. Later changes are blocked in the parent and gestureend cannot reach the removed surface's listener. Ctrl-wheel remains suppressed until another gesturestart clears the ownership.
- evidence: read
- severity: medium
- size: function
- cause: ownership reacquired after synchronous teardown
- confidence: sure

## A change in wheel priority during one event can skip the outer surface
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:66 (wheelInput)
- scenario: A wheel lands on a nested camera and the outer loupe's wheelFirst callback initially returns false, deferring to the nested surface. A descendant listener opens the loupe synchronously and leaves the event unclaimed. The outer bubble listener calls wheelFirst again, now gets true and skips the event even though capture never dispatched it.
- evidence: read
- severity: medium
- size: function
- cause: capture decision recomputed during bubbling
- confidence: sure

## Dragging across views keeps an over-scoped held key in the press view
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:70 (followPointer)
- scenario: Hold a key bound with over reach, then drag from the left view into the right view of one canvas. The pointer resolver pins that pointer ID to the left view for its drag. followPointer uses the same pinned lookup, so cross sees the left view again and leaves the key action there even while the pointer is physically over the right view. The drag needs its press route while the over binding needs the view at the current point.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: physical hover resolved through a gesture pin
- confidence: sure

## A double-click observer that removes itself can leave the native double-click unclaimed
- where: packages/routing/src/interactions/dispatcher/channels/nativeDoubleClicks.ts:8 (nativeDoubleClicks)
- scenario: A host provides an onDoubleClick observer that performs an action and synchronously clears itself with a committed update. No double-click binding matches. The recognizer calls the observer, then returns unhandled for the binding. The native claim checks the latest observer after that callback has cleared it, so the browser's ensuing dblclick reaches an enclosing double-click handler without defaultPrevented, despite the observer already acting.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: observer presence reread after invoking user code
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

<!-- done: 5 findings, files read: 11 -->
