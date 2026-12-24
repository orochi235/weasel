## A held over-key misses a binding when it enters a view through an unbound view

- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:106 (cross)
- scenario: Hold a key with an over binding in the left view, move through a middle view with no binding for it, then enter a right view with a binding for the same key. The middle view releases the left handle and leaves no entry in held. Crossing into the right view skips the still-down key, so its action never starts until a fresh keydown or surface entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crossing retries only keys released during that crossing
- confidence: sure

## A canvasless keyboard dispatcher misses inert-backed dialogs in a shadow tree

- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:35 (hiddenOutside)
- scenario: Open an ARIA dialog inside an open shadow root, with the dialog the only child of its root and all page siblings of the host inert. Focus a button inside the dialog and press a shortcut that the canvasless page dispatcher binds. Focus resolution reaches the button correctly, but the outside check stops at the shadow boundary and counts zero hidden siblings. The page shortcut runs behind the dialog.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside walk stops at the shadow root
- confidence: sure

## A canceled wheel can still invoke the dispatcher on its own surface

- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput.capture)
- scenario: A host capture listener above a surface handles and prevents a wheel without stopping propagation. If it landed directly on the surface, the surface still runs its wheel binding and can scroll or zoom a second time. The same prevented event is treated as spent when the surface hears it from a nested surface in the bubble phase.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation check exists only on the bubble path
- confidence: sure

## The held-pointer recovery move can synthesize a click after an unseen release

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:305 (onUp)
- scenario: Press on the surface, release outside the document without the session seeing a drag or an up, then move back in. The session ends on the first move with no buttons. The pointer channel knows the release location is unknown, but gives the move to the recognizer as an ordinary release. A still-buffered press dispatches a click at the reentry point and can participate in a double click.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: recovery and real release share click synthesis
- confidence: sure

## A nested WebKit pinch can also drive the outer surface's wheel binding

- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:30 (wheelInput)
- scenario: A nested surface handles WebKit pinch with its wheel channel disabled. Its outer surface has a Ctrl-wheel zoom binding. Safari's wheel copy bubbles through the inner surface unclaimed, and the outer surface sees only its own inactive pinch state, so both surfaces react to the same trackpad pinch.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: wheel suppression consults only the local pinch channel
- confidence: sure

## The first Ctrl-wheel copy after blur can escape pinch suppression

- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:91 (halt)
- scenario: Blur during a claimed Safari pinch. If its next Ctrl-wheel copy reaches the surface before its next gesturechange, live returns false because halt left heardAt unset. A Ctrl-wheel binding runs even though the pinch has been halted. After the first late gesturechange, the same wheel copy is suppressed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: halt discards the freshness of the claimed stream
- confidence: sure

## A replaced pinch view can send the rest of its gesture to the root

- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:65 (pinchEventOf)
- scenario: Start a pinch over an inset with zoom enabled, close the inset while keeping the surface mounted, then keep pinching. The stored inset ID no longer resolves, so the core falls back to the root and the remaining scale steps can zoom its camera. The claimed gesture should stop applying steps when its original target disappears.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pinned view is reused without checking that it still exists
- confidence: sure

## Yielded pointer IDs survive when the item releases outside the surface

- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:289 (onMove)
- scenario: An item's session takes a pointer from its surrounding surface mid-move and captures it. The item releases outside the surface's DOM subtree, such as after moving to a portal. The surface has already canceled its document session, so it hears neither an up nor a cancel to clear takenOnMove. Repeated takeovers with fresh pointer IDs leave entries for the lifetime of the surface.
- evidence: read
- severity: low
- fix:
- size: function
- cause: takeover cleanup relies on an event bubbling through the old surface
- confidence: sure

## A released secondary pointer can consume a different pointer's native menu

- where: packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:51 (nativeMenus.take)
- scenario: Release a mouse secondary press that the dispatcher took. Within 500 ms a different pointer, such as a pen at the same screen point, emits a named contextmenu that the pointer channel did not take. The release match uses only position and time, so the pen's contextmenu is marked as the mouse's and never reaches its binding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: released menu matching drops the pointer ID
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

<!-- done: 9 findings, files read: 11 -->
