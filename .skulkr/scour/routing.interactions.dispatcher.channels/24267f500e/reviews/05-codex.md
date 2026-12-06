## A drop preview can stay on the previous view
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:48 (dropPreview.show)
- scenario: Drag between two adjacent views with their own preview targets and identical local coordinate ranges. If successive dragover events have the same world point, action ID, modifiers, item types and binding params, the old view keeps its preview and the new view never gets one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: preview cache omits the view and dependency context
- confidence: sure

## Pointer arrival replays text-field chords into bindings that lack inFields
- where: packages/routing/src/interactions/dispatcher/channels/overKeys.ts:68 (followPointer.arrive)
- scenario: With focus in an input outside the canvas, hold Ctrl+C and move the pointer onto the canvas. The original keydown only reaches bindings with inFields, but the saved key is replayed with OVER_ONLY and can start a canvas key-held action whose binding never opted into fields.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: design
- cause: down-key state omits field reach
- confidence: sure

## A handled widget keydown can start a held gesture when the pointer enters
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:78 (keyboardInput.onKeyDown)
- scenario: A focused custom widget handles Space and calls preventDefault in its keydown listener. The window bubble listener skips immediate dispatch but saves Space. Moving the pointer onto the canvas while Space is still down can then start its over-only Space gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: replay bookkeeping precedes the default-prevented check and conflates widget consumption with routing on another surface
- confidence: sure

## Removing a view and tearing down input can strand a pointer gesture
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:161 (attachInput teardown)
- scenario: Start a drag on a consumer-supplied view dispatcher, remove the view from targets without disposing the dispatcher, then disable input. pointer.dispose cancels the DOM session with dispatch suppressed, and cancelAll only reaches the current targets. The removed dispatcher's handle never receives onEnd.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: design
- cause: teardown uses current membership and retains no dispatcher ownership for pointer sessions
- confidence: sure

## Moving between views never sends hover-off to the old view
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:35 (hoverReports.hover)
- scenario: Set a highlight through a hover binding in view A and clear it through a hover leave binding scoped to A. Move straight into adjacent view B on the same element. The next hover runs only on B and carries A's hit as its from, then subsequent exits also go to B. A's highlight remains.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the new hover overwrites prior view state without dispatching an exit on view change
- confidence: sure

## The first update of a later multitouch gesture uses the previous view's coordinates
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:18 (touchView.within)
- scenario: Finish a two-finger pinch in view A without a tap, then start a two-finger pinch in view B. The recognizer computes the new gesture's initial centroid via within before dispatch switches the stored view to B. Its start gets a centroid local to A and the next update gets one local to B.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: ended view still participates in coordinate conversion
- confidence: sure

## A held-hover binding can stay disabled after the pointer routes to another view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:74 (hoverHeard)
- scenario: Enable hover without pointer dispatch, with a held-hover binding scoped to view B. Press in A, move there, and drag into B. The hover-only listener routes each move by position, but the cached false answer from A suppresses B's hover binding until release.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: held-hover eligibility cache ignores routed view changes
- confidence: sure

## Teardown leaves state installed by hover actions
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:153 (attachInput teardown)
- scenario: A hover action sets a highlight in an external store and its hover leave binding clears it. Disable input while the pointer rests over the highlight. The listeners are removed and hover.clear forgets the last hit without emitting a leave, so the external state survives.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: teardown discards hover facts before notifying hover subscribers
- confidence: sure

## A claimed WebKit pinch still lets another wheel listener on the same element zoom
- where: packages/routing/src/interactions/dispatcher/channels/wheel.ts:31 (wheelInput.onWheel)
- scenario: A canvas embeds a second camera listener on the same element and it runs in the capture phase after the dispatcher. Safari emits Ctrl+wheel during a claimed GestureEvent pinch. The dispatcher calls stopPropagation but the second capture listener still receives the duplicate zoom sample.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: duplicate-event suppression stops propagation only between elements
- confidence: sure

## A nested pinch can change owners after the ancestor claims it
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:95 (webkitPinchInput.onGestureChange)
- scenario: Put an inward-only pinch binding on an inner surface and an unrestricted pinch binding on its ancestor. The ancestor claims gesturestart because the inner binding cannot match unit scale. Start by spreading, which updates the ancestor, then reverse direction. The inner listener handles the inward change before the ancestor sees it, so one gesture changes two cameras.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pinch ownership is not recorded for the entire native stream
- confidence: sure

## An unrelated context menu can trigger a pending touch hold early
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:23 (contextMenuInput.onContextMenu)
- scenario: Keep a finger or pen down on a touch-capable laptop and invoke the focused element's menu with the keyboard, or right-click with a mouse before the hold timeout. The contextmenu channel asks takeNativeHold without passing the native event, so it fires the touch or pen action early and swallows the menu request.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: hold deduplication tests only whether any hold is pending
- confidence: sure

## Ctrl+Alt punctuation shortcuts can be classified as text in Firefox
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:25 (typedWithAltGraph)
- scenario: On Firefox for Windows, press a plain Ctrl+Alt+[ chord in a field with an opted-in shortcut. If the browser reports AltGraph for that chord, codeLetter('BracketLeft') is undefined, so fieldChord classifies the chord as text and the binding is never asked.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: physical base-key heuristic only recognizes letters and digits
- confidence: likely

## A long-press feedback store stays armed after its option changes mid-hold
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:75 (holdPublisher)
- scenario: Supply a LongPressOptions.state store, start a touch hold, then replace the option with a different store or omit it while still holding. Cancellation, release and timeout all publish null through the latest option. The original store retains the pending hold indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup resolves the current store instead of the store that received the pending hold
- confidence: sure

## A hover leave reports held as false even while a pointer is down
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:61 (hoverReports.leave)
- scenario: With hover-only enabled, press on the surface and drag outside. A leave binding that uses its held parameter to decide whether to preserve drag feedback receives false. The leave path always omits held even though the move path reads the live pointer count and immediate params expose held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: leave synthesizes the hover without its button state
- confidence: sure

## One release can leave a second keymap permanently marked held
- where: packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts:33 (keymapKeys.release)
- scenario: A leader action pushes two different keymap levels in one keydown so the innermost level initially has priority. holdOpened marks both with the same physical key. Tap and release the leader without striking another key. KeymapStack.release clears the marker from only the first level, while the keyboard forgets the leader. The inner level retains its held marker and can swallow future unmatched keys as a held map indefinitely.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/keymapStack.ts
- size: function
- cause: one release is sent for a token that the stack assigned to multiple levels but releases only once
- confidence: sure

## A delayed drop can dispatch into the root with coordinates from a removed view
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:113 (ingestInput.onDrop)
- scenario: Drop text onto a secondary view, then remove that view while getAsString is pending and leave the surface mounted. Restoring dropView sets a removed ID and dispatchCore falls back to the root dispatcher. A root binding can insert at world coordinates computed with the removed view's camera.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: function
- cause: async drop pins a view ID with a silent fallback to root
- confidence: sure

## An active gesture can leave an obsolete hover prediction in the trace
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:214 (hoverCursorInput.changed)
- scenario: With live tracing on, hover over a binding and press a key that opens an ongoing action without another pointer move. The dispatcher notification installs the active cursor but leaves the pre-gesture live drag prediction published. If the key event does not reach the cursor's window bubble listener, the obsolete prediction remains while the gesture is active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dispatcher notifications update the cursor directly and bypass live prediction cleanup
- confidence: sure

## Two pointer dispatcher attachments on the same element can take the same press
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:249 (takesPress)
- scenario: Mount two dispatchers on one element, each with pointer enabled and a click or drag binding. Both canvas listeners open a session for the same primary press. heldWithin explicitly excludes sessions originating on the same element, so neither yields and both dispatch actions for the same gesture.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts, packages/routing/src/interactions/dispatcher/dispatchCore.ts
- size: design
- cause: press ownership checks nested sessions but has no same-element arbitration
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

<!-- done: 18 findings, files read: 20 -->
