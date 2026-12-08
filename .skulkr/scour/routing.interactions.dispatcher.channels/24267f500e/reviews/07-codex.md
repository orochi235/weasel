## Keeping a second pointer over the canvas can route keys to the pointer that left
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:295 (trackPointerOver)
- scenario: On a split canvas, leave one hover-capable pointer over view A, move a second pointer over view B, then move the second pointer off the canvas. The first pointer keeps the over flag true, but the next over shortcut still uses the departed pointer's coordinates in B until the first moves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one shared position for multiple tracked pointers
- confidence: sure

## Releasing after an unheard move can strand the old view's hover UI
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:61 (released)
- scenario: On a hover-only split surface, show an overlay with a hover binding in view A. Hold a pointer button and move to B, where no binding asks for held hover, then release in B. Release silently replaces A's hover facts with B's, so neither the next hover nor a surface leave sends A its hover-off.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release overwrites the last reported view
- confidence: sure

## Leaving after an unheard move can send hover-off for a target that never received hover
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:67 (leave)
- scenario: Hover object A to highlight it, then hold a button and drag outside with no held-hover binding. If held moves were ignored before the leave, leave hit-tests the ignored position and uses that hit as both the departing target and from, so an action that clears the prior object's highlight cannot identify A.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hover-off uses an unreported hit
- confidence: sure

## View-local drop previews can reuse stale client coordinates
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:22 (keyOf)
- scenario: Move a dragged file while its canvas scrolls or its view pans by the same amount, keeping the point in world space fixed. A preview anchored with the drop client's screen coordinates keeps the old position because the cache compares world coordinates and omits the changed client coordinates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview cache omits input coordinates
- confidence: likely

## A normal keyboard peer can consume a key during capture
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:102 (take)
- scenario: Attach a keyboard 'first' dispatcher and a keyboard true peer on the same surface. Focus a widget that prevents Escape in its own keydown handler. If the holder declines Escape, the peer's binding runs during window capture, before the widget can prevent it. The same peer used on its own waits for window bubble.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: peer forwarding defers only document-bubble listeners
- confidence: sure

## Hover reach can send a regular shortcut to the wrong view
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:114 (consider)
- scenario: With keys held by a split surface, leave the pointer resting in A and route the latest coordinate event to B, for example a wheel during a drag pinned to B. Press a shortcut bound normally in both views. Although normal keyboard input is documented to use the last routed view, the combined held and over pass runs both kinds of binding in A.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one routed view for two key reaches
- confidence: sure

## A modal's ARIA-hidden sibling canvas can still take keys through a shadow root
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:23 (hiddenBy)
- scenario: Put an active canvas inside a shadow host. Open an ARIA dialog without aria-modal beside it and set aria-hidden on the host. Press an unclaimed shortcut in the dialog. hiddenBy hits the shadow root boundary before it can see the hidden host, so the background canvas can handle the key or paste.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hidden ancestor traversal stops at shadow boundary
- confidence: sure

## A pinch's wheel copy can reach an unclaimed peer before the pinch owner's wheel handler
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:29 (onWheel)
- scenario: Attach two wheel and pinch dispatchers to one element. The first has a Ctrl-wheel binding but no pinch binding, and the second claims WebKit pinch. When Safari also sends Ctrl-wheel, the first dispatcher's pinchLive is false and it handles the wheel before the owner sees it, applying both effects to one physical gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: design
- cause: wheel deduplication uses listener-local ownership
- confidence: sure

## Unmounting a pinch owner blocks the enclosing dispatcher's remaining gesture changes
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:135 (attachInput teardown)
- scenario: A nested surface claims a pinch and unmounts while fingers remain on the trackpad. It removes its gestureend listener without releasing the owner token. The outer surface had tracked the cumulative baseline on the changes but rejects every subsequent change because the detached surface still owns the gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: teardown leaves a global gesture owner
- confidence: sure

## A second blur forgets that a halted pinch was claimed
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:87 (halt)
- scenario: Blur the window during a claimed gesture, refocus and blur again before gestureend. The second halt replaces the claimed halted record with an unclaimed one because pinchLive was already reset. Further changes no longer suppress native zoom or their Ctrl-wheel copies.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated halt overwrites claimed state
- confidence: sure

## The first held mouse move outside the canvas can still run hover bindings
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:248 (onMove)
- scenario: Hold a mouse button over an object and drag out of the canvas with pointer capture. The document-capture session calls hover.moved before the canvas tracker can reject the out-of-bounds move, and pointerleave is deferred by capture. The held-hover binding runs outside and can change the hover cursor or preview there.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: captured moves reach hover before surface-boundary handling
- confidence: sure

## A dwell that activates a painted cursor leaves it without a pointer position
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:233 (changed)
- scenario: Start a gesture with a CSS active cursor and hold the mouse still until the action changes to a painted cursor. The dispatcher notification selects the painted cursor through showFlying, but only refresh supplies its position. The painted cursor has no position until the next move or other refresh.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cursor updates bypass pointer positioning
- confidence: sure

## Modifier changes while the window is unfocused leave the hover prediction stale
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:93 (onWindowBlur)
- scenario: Hold Shift with the mouse resting over the canvas and switch windows. Release Shift elsewhere and focus the original window without moving the mouse. The hover channel retains Shift in its last sample and its modifier-dependent hover or cursor can remain in the shifted state indefinitely.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: blur leaves cached hover modifiers untouched
- confidence: sure

## Focus loss can leave a hover-only surface showing the held cursor
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:235 (listenHover)
- scenario: On a hover-only surface with a grab cursor, hold a button and move to clear the idle cursor, then switch windows. The held-pointer tracker clears the press on blur but the hover-only channel neither sees a release nor refreshes on the new count. Returning without moving leaves the idle cursor missing.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: idle cursor restoration listens only to pointerup
- confidence: sure

## An inner surface can swallow a file the outer surface accepts
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:103 (onDrop)
- scenario: An inner surface accepts images and its outer surface accepts PDFs. Drop a PDF with an item type left blank but a readable File with type application/pdf. The inner preflight treats the blank item type as a wildcard, takes the DOM event, and excludes the outer surface. The later dispatch uses the readable PDF type, so the inner binding does nothing and the PDF is lost.
- evidence: read
- severity: medium
- fix: packages/routing/src/ingestion/ingestItems.ts
- size: function
- cause: drop ownership uses protected-mode placeholders
- confidence: sure

## A stationary drop preview can retain the previous binding's modifier roles
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:49 (show)
- scenario: While dragging at a fixed point with Shift held, switch between two bindings for the same action and params that map its copy role to different keys. The preview should reflect the new role state, but show skips recomputing the effective parameters because the action, physical modifiers and raw binding params are equal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache omits binding-derived roles
- confidence: sure

## Holding both Meta keys can release a chord while Meta is still held
- where: packages/routing/src/interactions/dispatcher/channels/keysDown.ts:59 (up)
- scenario: Hold both Command keys and engage a Command-modified key-held binding. Release just one Command key. The keyup still reports metaKey true, but up releases all marked keys immediately. A held keymap leader is released by the same test in keymapKeys.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
- size: line
- cause: Meta release recovery ignores the remaining Meta key
- confidence: sure

## An inactive keymap can strip AltGr from a valid pointer-over chord
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:154 (considerHere)
- scenario: Open a keymap on canvas A, then give canvas B the keys while leaving A's keymap open. Put the pointer over A and type an AltGr character that A has explicitly bound as a Ctrl+Alt over shortcut. The presence of A's open keymap makes the channel try only the modifier-stripped character even though the keymap router bypasses that keymap altogether for over-only input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: AltGr handling ignores whether the keymap can hear the key
- confidence: sure

## Removed dispatchers lose repaint notifications while their gestures still run
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:177 (trackDispatchers)
- scenario: Start a gesture with an overlay on a view dispatcher, then remove that dispatcher from the live list while its gesture is still open. If a caller cancels the gesture directly before another DOM input reaches it, its overlay state clears without the redraw notification. The used set still tracks the dispatcher for cancellation, but the redraw subscription has already been removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw watches only the live view list after an update
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/attachInput.ts
packages/routing/src/interactions/dispatcher/buildDispatchRecord.ts
packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/listeners.ts
packages/routing/src/interactions/dispatcher/channels/modal.ts
packages/routing/src/interactions/dispatcher/channels/overKeys.ts
packages/routing/src/interactions/dispatcher/channels/paste.ts
packages/routing/src/interactions/dispatcher/channels/pointer.ts
packages/routing/src/interactions/dispatcher/channels/touchView.ts
packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
packages/routing/src/interactions/dispatcher/channels/wheel.ts

<!-- done: 19 findings, files read: 20 -->
