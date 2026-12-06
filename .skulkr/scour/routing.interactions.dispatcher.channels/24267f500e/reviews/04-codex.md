## A capture-phase keyboard dispatcher can run a bubble-phase peer before the focused widget
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:86 (keyboardInput.onKeyDown)
- scenario: Mount two dispatchers on one element. The key owner uses keyboard='first' and has no binding for Escape. Its peer uses keyboard='page' and binds Escape. Focus a widget that handles Escape with preventDefault on keydown. The capture listener hands Escape straight to the peer before the widget hears it, so the peer's action runs despite the page mode's promise to let focused handlers act first.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
- size: design
- cause: peer handoff ignores listener phase
- confidence: sure

## Drop preview survives a switch to another view at equal world coordinates
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:48 (dropPreview.show)
- scenario: Drag from a point in one view to an equivalent local point in a second view with the same world transform, action ID, params, and MIME types. The first view's preview remains active even though the second view supplies different dependencies and should get its own preview.
- evidence: read
- severity: medium
- size: function
- cause: cache key excludes target view and action identity
- confidence: sure

## Pointer arrival bypasses keyboard restrictions for editable fields
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:68 (followPointer.arrive)
- scenario: Focus an input, hold Ctrl+K while the pointer is outside the surface, then move it over the surface without releasing K. Keyboard dispatch gates the chord to bindings that declare inFields, but arrival can start an over key-held binding lacking inFields.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: function
- cause: replay loses editable-target reach
- confidence: sure

## A new multitouch gesture calculates its opening centroid in the previous gesture's view
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:18 (touchView.within)
- scenario: End a moved two-finger pinch in the left view, then begin a new one in the right view with a different local origin. With no tap to clear the pin, the recognizer calls toSurface while the left view is still set. Only the following dispatch switches the pin to the right, so the right action starts with a left-local centroid and can jump on its first update.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: coordinate conversion precedes replacement of the ended view pin
- confidence: sure

## Ending a WebKit pinch on blur lets its duplicate wheel events through
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:73 (webkitPinchInput.halt)
- scenario: Safari reports a claimed trackpad pinch as gesture changes and Ctrl+wheel. Blur during the pinch, then deliver its remaining inputs before gestureend. The gesture events remain consumed, but live() becomes false immediately, so the Ctrl+wheel path can zoom or scroll from the very same halted gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/wheel.ts
- size: function
- cause: halted ownership omitted from wheel suppression
- confidence: sure

## A second ingest channel clears the active drop indicator on a shared surface
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:45 (ingestInput.onDragOver)
- scenario: Attach two ingest dispatchers to one element. The first accepts a dragged PNG, sets weasel-dropover and takes the event. The second sees the event was taken and removes the same class, leaving the accepted target without its drop indicator.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: independent channel instances mutate a shared class without ownership
- confidence: sure

## A keyboard-only dispatcher leaves over bindings routed to the wrong view
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)
- scenario: Disable pointer and hover channels on a surface with a root view and an inset view. Move into the inset with no key held, then press a key bound over the inset. Tracking sets pointerOver but never routes to the inset, because arrival only routes while replaying a held key. The new key is resolved in the root or a stale view instead.
- evidence: read
- severity: medium
- size: function
- cause: over tracking records presence without the current view
- confidence: sure

## A channel that never painted a cursor clears a shared cursor override on teardown
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:52 (cursorOverride.clear)
- scenario: Share one cursor sink between a pointer dispatcher and a keyboard-only dispatcher. While the pointer dispatcher is showing an affordance cursor, unmount the keyboard-only dispatcher. Its unconditional hover cleanup clears the sink's override even though it never applied one, so the cursor drops back to the base.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: line
- cause: clear writes to the sink without checking prior ownership
- confidence: sure

## An unrelated right-click can fire a pending pen or touch long-press early
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:23 (contextMenuInput)
- scenario: Hold a pen stationary with a long-press timer pending, then right-click the same surface with a mouse. The mouse contextmenu calls the parameterless takeNativeHold, which fires the pending pen hold immediately and consumes the mouse menu. Only the native menu belonging to the held pointer should stand in for its timer.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/attachInput.ts, packages/gestures/src/recognizer/pointerRecognizer.ts
- size: function
- cause: native menu treated as a hold signal without matching its source
- confidence: sure

## A modifier key consumed upstream can leave an active drag using stale modifiers
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:186 (listenPointer)
- scenario: During a stationary drag with Shift held, release Shift while a focused widget stops propagation of keyup. The keyboard channel's capture listener hears the release, but the drag's window bubble listener never resends its sample. Its constraint remains active until another pointer event.
- evidence: read
- severity: medium
- size: function
- cause: drag modifier tracking depends on keyup bubbling
- confidence: sure

## Hover leave bindings in the old view miss a crossing into another view
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:37 (hoverReports.hover)
- scenario: Put a hover leave binding on a target in the left view, then move directly from that target into the right view on the same element. The move carries the left target as from but dispatches only in the right view, so the left view never gets the leave it would receive if the pointer left the element entirely.
- evidence: read
- severity: medium
- size: function
- cause: previous hit is carried across views without dispatching on the previous view
- confidence: sure

## Ctrl+Alt chords in text fields can be mistaken for AltGr on non-QWERTY layouts
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:24 (typedWithAltGraph)
- scenario: On Windows Firefox with French AZERTY, a plain Ctrl+Alt chord for the letter A can report key='a', code='KeyQ' and AltGraph=true. The helper compares the typed letter to the US position's Q and decides the chord typed an AltGr character. A matching Ctrl+Alt+A binding with inFields is never offered the event.
- evidence: read
- severity: medium
- size: design
- cause: physical US key label used as the current layout's unmodified key
- confidence: likely

## Pointer capture keeps over-only key bindings live outside the surface
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:255 (trackPointerOver.onOver)
- scenario: Start a captured drag on the surface, pull the mouse outside its bounds and press a key with an over-only binding. Capture retargets the move to the surface and defers pointerleave, so tracking still says the pointer is over it and the binding runs outside.
- evidence: read
- severity: medium
- size: function
- cause: pointer-over detection trusts captured event targets
- confidence: sure

## Key and paste input can escape a modal in an open shadow root
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:49 (inModalOver)
- scenario: Open an aria-modal dialog in an open shadow root and focus a button inside it while a canvas outside still holds the keys. A composed Escape event reaches the window with the shadow host as its target. The modal walk starts at the host, misses the inner dialog, and the canvas can take Escape.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: function
- cause: modal detection uses retargeted DOM ancestry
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

<!-- done: 14 findings, files read: 20 -->
