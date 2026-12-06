## A stationary drag keeps the previous view’s preview after crossing into another view
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:46 (show)
- scenario: Adjacent views have independent preview layers and both map the boundary point to the same world coordinates, such as after a view layout change under a stationary drag. Both resolve the same action ID and params. The previous view’s preview stays mounted because the cache key ignores the routed view and the action instance.
- evidence: read
- severity: medium
- size: function
- cause: preview cache omits routing identity
- confidence: sure

## Entering the canvas with a field shortcut held bypasses the inFields requirement
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:58 (followPointer.arrive)
- scenario: Focus a text input outside the canvas and press F2 while the pointer is outside. Move the pointer onto the canvas before releasing F2. The original keydown sets field reach, but pointer arrival replays it with plain OVER_ONLY and can start an over-only F2 hold that did not opt into fields.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: function
- cause: key replay drops field reach
- confidence: sure

## Teardown can strand held keys on removed view dispatchers
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)
- scenario: Start a key-held action in a secondary view, remove the view from the live target list and then rebind the listeners before keyup. The channel has the original dispatcher in its held-key entry, but teardown removes the keyup listener without releasing that entry and only cancels current dispatchers. The removed dispatcher can retain the handle.
- evidence: read
- severity: medium
- size: function
- cause: teardown only cancels live dispatchers
- confidence: sure

## Pointer capture keeps over-only key bindings active outside a surface
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)
- scenario: Drag with capture from a canvas onto the surrounding page. Captured pointermoves still target the canvas and the browser defers pointerleave. A key pressed outside reaches the canvas's over-only bindings, and an already started over-only hold keeps running.
- evidence: read
- severity: medium
- size: function
- cause: over tracking trusts captured event targets
- confidence: sure

## Keyboard shortcuts can route to the wrong view under a resting pointer
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:131 (keyboardInput.press)
- scenario: Rest the pointer over view A, then let a long-press timeout for another pointer in view B run, or let another positional channel route to B. Press an over-only key bound in A. The keyboard channel knows only that the pointer is over the surface and dispatches on the last routed view, so A misses the key and B can take it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: shared routed view substitutes for pointer location
- confidence: sure

## Moving into another view leaves the previous view’s targeted hover active
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:37 (hoverReports.hover)
- scenario: Register paired view-A hover and hover-leave bindings for a body. Move from that body directly into view B on the same canvas. Only B receives the transition event, with A's body as its from target. A never receives the leave, and B can receive a leave for a body it never hovered.
- evidence: read
- severity: medium
- size: function
- cause: hover history crosses view boundaries without dispatching a leave
- confidence: sure

## A held-hover binding in another view is skipped for the rest of the press
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:74 (hoverHeard.hears)
- scenario: Mount the hover-only channel on a canvas with views A and B. Press and move first in A, where no held-hover binding is live, then move into B with the button still down. B has a view-scoped held-hover binding, but the cached false from A suppresses every move in B until release.
- evidence: read
- severity: medium
- size: function
- cause: held-binding cache persists across view changes
- confidence: sure

## A new multitouch gesture can start with its centroid in the previous view’s coordinates
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:28 (touchView.dispatch)
- scenario: Pinch in view A and lift both fingers after moving them far enough to rule out a tap. Start a pinch in inset view B. The two-finger end left A stored for a possible tap. The recognizer calls toSurface before dispatch can repin to B, so B gets its opening centroid converted in A's coordinate system. Its next sample uses B's coordinates.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: design
- cause: view pinning happens after geometry conversion
- confidence: sure

## WebKit pinch fallback can run a second action after an inner surface claims the stream
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:94 (onGestureChange)
- scenario: Put an outward-only pinch binding on an inner surface and an unrestricted pinch on its ancestor. The ancestor claims the unit-scale start. An outward change runs the inner action, then an inward change can run the ancestor action because ownership is tested on the current DOM event only. The ancestor also still divides by the scale of its last heard change, which skipped the inner surface's samples.
- evidence: read
- severity: medium
- size: design
- cause: pinch ownership and scale baseline can diverge between samples
- confidence: sure

## Unbound secondary presses lose the browser’s context menu
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:21 (onContextMenu)
- scenario: Right-click a surface with its context-menu channel enabled and with neither a secondary drag nor a menu binding at that location. The pointer channel declines the press, but the context-menu listener prevents default before resolving anything. The documented native menu fallback is suppressed.
- evidence: read
- severity: medium
- size: line
- cause: native menu canceled before checking ownership
- confidence: sure

## A nested widget’s handled wheel can still zoom the enclosing canvas
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:63 (wheelInput.bubble)
- scenario: A nested dispatcher surface contains a widget that handles wheel by calling preventDefault without stopping propagation. Its dispatcher declines the wheel. The outer bubble handler runs its viewport action even though the widget consumed the event.
- evidence: read
- severity: medium
- size: line
- cause: fallback ignores defaultPrevented
- confidence: sure

## Asynchronous drops can dispatch into the root after their destination view disappears
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:112 (onDrop materialization callback)
- scenario: Drop text or a file over inset view B, then close B while the data is materializing. If the attachment stays mounted, the callback restores B's ID but dispatcherNow falls back to the root because B no longer exists. The root can ingest the payload at world coordinates converted for B.
- evidence: read
- severity: medium
- size: function
- cause: deferred drop restores a view ID without validating the destination
- confidence: sure

## A widget’s prevented keystroke can be replayed when the pointer enters the canvas
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:78 (keyboardInput.onKeyDown)
- scenario: Focus a HUD widget that handles a key with preventDefault while the pointer is outside the canvas. Keep the key down and move the pointer onto the canvas. The dispatcher skipped the initial keydown but recorded it first, so followPointer.arrive can start a canvas hold for the same key the focused widget consumed.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: design
- cause: replay tracking conflates keys consumed by widgets and other surfaces
- confidence: sure

## AltGr’s typing modifiers leak into a replayed key hold
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:65 (followPointer.arrive)
- scenario: On a Windows keyboard where AltGr+Q produces @, hold AltGr+Q while moving a mouse onto a canvas with a plain @ over-only keyHeld binding. The direct keyboard path tries the typed character without Ctrl and Alt. The arrival path uses the pointer event's Ctrl and Alt flags and never tries the normalized character.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: function
- cause: held-key replay drops AltGraph typing information
- confidence: sure

## A bubbled context menu can be suppressed by an unrelated pointer hold
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:23 (onContextMenu)
- scenario: Use a pen or touch to hold on the surface and press the keyboard ContextMenu key on a focused control in it. The context-menu listener calls takeNativeHold with no event identity, so it fires or absorbs the pointer hold and drops the keyboard menu. The secondary-menu path likewise treats any context menu as its own while a secondary press is held.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: synthesized menus tracked without matching event source
- confidence: sure

## Replacing a long-press state store leaves the old store holding a live press
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:75 (holdPublisher)
- scenario: Press with a pen while store A receives long-press progress, then replace or remove the longPress state store before releasing. The subsequent null update goes only to the current store, leaving A's subscribers with a pending press after release or teardown.
- evidence: read
- severity: low
- size: function
- cause: hold cleanup targets latest store instead of published store
- confidence: sure

## Removing the hover listeners can leave a hover action’s UI visible
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:153 (attachInput teardown)
- scenario: Bind hover to show an overlay and hover-leave to clear it. Move over the canvas, then disable the dispatcher or rebind its channels while the pointer stays still. Teardown discards the hover facts without emitting leave. The immediate action has no in-flight handle for cancelAll to clear, and the next listener set has no prior hover to leave.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: teardown forgets hover state without ending the interaction
- confidence: sure

## Disabling ingestion on the key owner also disables its peer’s paste handler
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:115 (attachInput)
- scenario: Mount two dispatchers with separate input scopes on one element. Keep keyboard enabled on both, turn ingestion off on the first, and bind paste on the second. Press the element so the first scope holds the keys. The first has no paste listener to offer the event to its peer, and the second's listener returns because its scope does not hold the keys.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts, packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
- size: design
- cause: peer paste delegation depends on ingestion being enabled at the owner
- confidence: sure

## A second dispatcher on the same element clears the drag-over indicator
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:45 (onDragOver)
- scenario: Attach two ingest channels to one canvas. The first accepts an OS drag and adds weasel-dropover. The second sees the taken event and removes the class from that very canvas. The accepted drop still runs, but the consumer's drop-over styling never appears.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: per-dispatcher cleanup mutates a shared element class
- confidence: sure

## Suppressed Safari pinch wheels still reach other listeners on the canvas
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:32 (onWheel)
- scenario: A canvas with both a Safari gesture binding and a later capture listener for Ctrl+wheel receives both streams for a pinch. The duplicate-wheel branch calls stopPropagation, which still allows later listeners on the same target and phase to run. A host camera listening there can zoom in addition to the gesture action.
- evidence: read
- severity: low
- size: line
- cause: duplicate pinch wheel propagation stops only between targets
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

<!-- done: 20 findings, files read: 20 -->
