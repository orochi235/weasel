## A hover can leave the wrong view after a drag
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:63 (hoverReports.released)
- scenario: Hover a node in view A so its hover action shows UI, then drag from view B without a held-hover binding and release in B → the release silently overwrites A's facts with B's, so even the next move or surface exit never sends A its hover-off. The last reported view should hear its exit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unreported samples replace reported hover state
- confidence: sure

## An unrelated pointer leaving clears the remaining pointer's hover
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:219 (listenPointer)
- scenario: Two pointers are over the surface and the most recent move is from the one that stays → lifting the other touch pointer generates pointerleave and unconditionally withdraws that hover and the cursor until another move. Hover belonging to the remaining pointer should stay active. The hover-only listener does the same at line 237.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: pointerleave ignores hover pointer identity
- confidence: sure

## A held over-key stays on the old view when the pointer crosses views
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:310 (trackPointerOver)
- scenario: Give adjacent views separate over-only key-held bindings for Space. Hold Space over A and move directly into B on the same element → A's gesture remains active and B never receives a down until the pointer leaves and re-enters the element, or the key is released and pressed again. The held key should follow the view under the pointer.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/overKeys.ts
- size: function
- cause: held over-key transitions track only element boundaries
- confidence: sure

## A rebind strands ownership of an ongoing WebKit pinch
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:135 (attachInput teardown)
- scenario: Start a claimed Safari trackpad pinch, then rebind the surface while fingers are still on the trackpad → removing the old gestureend listener leaves the old channel as gestureOwner and the replacement ignores every remaining change. The destroyed channel should release ownership and the remaining stream should be suppressed or handed over coherently.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: pinch ownership has no teardown
- confidence: sure

## A second window blur drops suppression for a halted pinch
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:88 (halt)
- scenario: With a claimed trackpad pinch still streaming, blur the window, refocus and blur again before gestureend → the second halt replaces claimed:true with false because pinchLive was cleared by the first halt. Subsequent gesture changes and their Ctrl-wheel copies can drive native zoom or wheel bindings even though the WebKit stream is still halted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: halt overwrites ownership with reset live state
- confidence: sure

## Ctrl-wheel copies bypass pinch suppression on a peer wheel channel
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:120 (attachInput)
- scenario: Mount an instrument with pinch enabled and a camera with wheel enabled on the same surface. When Safari reports both streams, the instrument claims the gesture but the camera checks its own inactive pinch instance and handles the Ctrl-wheel copy, applying a second zoom. Wheel suppression should follow the claimed stream across the surface's dispatchers.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: design
- cause: wheel deduplication reads channel-local pinch state
- confidence: sure

## A drop preview can remain at its old screen position
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:25 (keyOf)
- scenario: A preview positions its UI from clientX and clientY. Move the canvas 30 pixels and move the dragged pointer with it so the next dragover has the same world point and resolved binding params → the cache skips the update and the UI stays at the previous screen point. The preview should receive the new client coordinates already supplied by immediateRunParams.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview cache key omits client coordinates
- confidence: sure

## Drop ownership is awarded before the real MIME can disqualify the inner surface
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:103 (onDrop)
- scenario: Drop a text file on a nested image-only target inside an outer target accepting text files. When the source reports an unknown pending file MIME, the inner image binding provisionally matches and marks the drop taken. The actual text MIME then makes the inner dispatch unhandled and the outer target never gets the file. The drop should be eligible to reach the outer target when its actual type rules out the inner target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: provisional MIME match settles final ownership
- confidence: sure

## An ARIA modal misses a shadow-contained canvas hidden behind it
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:24 (hiddenBy)
- scenario: Put the active canvas inside a web component's shadow root and open an ARIA dialog without aria-modal that sets aria-hidden on the canvas's host. A key typed on a noneditable element inside the dialog can still trigger the canvas shortcut because hiddenBy stops at the shadow root. The same host and dialog in light DOM correctly block the shortcut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hidden-ancestor walk stops at the shadow boundary
- confidence: sure

## A captured pointer keeps showing hover feedback outside its surface
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:193 (away)
- scenario: Start a captured drag and move beyond the surface bounds. Capture defers pointerleave, so left remains false even after trackPointerOver marks the pointer outside. The session continues to update the cursor and painted position and may report held hovers outside. Leaving the bounds should withdraw feedback even while capture continues delivering drag moves.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: hover exit depends on a pointerleave deferred by capture
- confidence: sure

## A removed dispatcher stops repainting while its gesture is still active
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:177 (trackDispatchers)
- scenario: Start a gesture that draws through a dispatcher overlay, remove its dispatcher from the live list with its handle still in flight, then end it directly through that dispatcher. The channel retains it in used for teardown but has already dropped its redraw subscription, so the final notification can leave the old overlay visible until an unrelated redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the watcher drops dispatchers retained for live gestures
- confidence: sure

## Carry completion can miss the handle when its view disappears
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:42 (carryInput.receive)
- scenario: Start a carry handle in a secondary view and remove the view from the resolver's live targets before the next move or drop. The pin remembers only its ID, so dispatcherNow falls back to root. Root can take the carry while the old handle never receives leave or drop, and the old dispatcher is only reached by later teardown. The original carry should be ended before routing a replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view pin does not retain the owning dispatcher
- confidence: sure

## Releasing one Command key ends chords still held with the other
- where: packages/routing/src/interactions/dispatcher/channels/keysDown.ts:59 (keysDown.up)
- scenario: On a Mac keyboard with two Command keys, hold both and start a Cmd-modified key-held gesture. Release just the left Command key while the right Command and the chord key remain pressed → the channel synthesizes the chord's keyup despite metaKey still being true. The same premature release affects keymap leaders and suppression of key repeats.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
- size: line
- cause: Meta keyup assumes the modifier is no longer down
- confidence: sure

## A drop action that checks actual file contents never gets the file
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:103 (onDrop)
- scenario: Bind a file drop to an action whose enabled gate accepts an image only when its File is below a size limit. On the actual drop event the file is readable, but the channel calls enabled with a MIME-only placeholder first, so the gate cannot see File.size and the drop returns before materialization. The actual drop's gate should be able to decide using the readable File.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop-time eligibility uses drag-time placeholders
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
