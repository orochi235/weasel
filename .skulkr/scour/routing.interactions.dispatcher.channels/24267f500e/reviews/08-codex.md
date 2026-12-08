## A live dispatcher removed from the view list stops repainting its gesture
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:177 (trackDispatchers)
- scenario: Start a gesture on a view dispatcher, then remove that view from the live list while retaining its ongoing handle. The change callback keeps the dispatcher in used but unsubscribes its redraw watch by syncing only the live list. An asynchronous handle update or teardown cancellation on that dispatcher no longer requests the repaint needed to update or clear its overlay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: watch set omits retained dispatchers
- confidence: sure

## Leaving after a silent drag can send hover-off to the wrong target
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:66 (leave)
- scenario: Hover over A to open hover UI, then drag across B with no held-hover bindings and leave the surface. The channel re-hit-tests the last silent move for hover-off, so a target-specific cleanup for A receives no exit while B can get an exit without ever receiving a hover. Releasing on B before the surface detaches also loses A because released overwrites its facts with B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: silent samples replace reported hover identity
- confidence: sure

## A shadow-root canvas bypasses the implicit ARIA modal barrier
- where: packages/routing/src/interactions/dispatcher/channels/modal.ts:23 (hiddenBy)
- scenario: Mount the canvas inside a custom element's shadow root. Open an ARIA dialog in a sibling subtree and let the modal library hide the custom element via aria-hidden. With focus on a noneditable control in the dialog and no explicit aria-modal, the canvas can still handle page keys and paste. hiddenBy walks parentElement and stops at the shadow root before reaching the hidden host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: light-DOM-only ancestor traversal
- confidence: sure

## A second window blur forgets ownership of a halted WebKit pinch
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:87 (halt)
- scenario: Blur a window during a claimed Safari pinch, refocus it and blur it again before gestureend. The second blur replaces the claimed halt with an unclaimed one because pinchLive is already false. Subsequent gesturechange events no longer get prevented and matching Ctrl+wheel copies can reach wheel bindings during the same physical pinch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-idempotent halt overwrites claim
- confidence: sure

## Detaching a pinch owner blocks surviving surfaces for the rest of its stream
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:136 (attachInput teardown)
- scenario: Start a WebKit trackpad pinch on an inner surface and unmount or rebind that dispatcher mid-gesture. No teardown clears its module-level gestureOwner token, and the removed listener cannot receive gestureend. Surviving surfaces reject otherwise eligible pinch changes under that token through the next gesturestart.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts
- size: function
- cause: gesture ownership lacks teardown
- confidence: sure

## Pinch changes jump to the root camera when their view closes
- where: packages/routing/src/interactions/dispatcher/channels/webkitPinch.ts:62 (pinchEventOf)
- scenario: Start a pinch over a secondary view and close that view during the gesture. Each further change restores the vanished id, and dispatchCore resolves that id to the root. A root zoom binding then moves the root camera using the ongoing pinch's scale steps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pinned view lifetime is unchecked
- confidence: sure

## A drop preview ignores changes to its client coordinates
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:23 (keyOf)
- scenario: Drag content across a view while it auto-pans so successive dragover samples map to the same world point. A preview that positions DOM UI using the supplied clientX and clientY stays at the first client point because the cache key only contains world coordinates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache omits preview inputs
- confidence: sure

## A surface-wide hover leave fires at an internal view boundary
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:48 (hover)
- scenario: Bind hover with motion set to leave and omit the target. Move directly from one view to another inside the same surface. hover emits an off event for the old view and the binding runs even though the pointer is still on the surface. The taxonomy defines an untargeted leave as leaving the surface.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/match.ts
- size: function
- cause: internal view transition uses a surface exit
- confidence: sure

## An over key can route to a pointer that already left
- where: packages/routing/src/interactions/dispatcher/attachInput.ts:295 (trackPointerOver)
- scenario: Keep one pointer over view A, move a second pointer over view B and lift or move that second pointer away. onOut removes it from the set but leaves the keyboard's position at B because A still keeps the surface pointed at. Press an over-scoped key before A moves and the binding resolves in B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: last position is unlinked from the remaining pointer ids
- confidence: sure

## An inactive keymap can suppress an over-scoped AltGr chord
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:154 (considerHere)
- scenario: Open a keymap on canvas A, activate canvas B, then point at A and type an AltGr character whose reported Ctrl+Alt chord binds an over action in A. A's open keymap makes considerHere skip the reported chord, though keymap routing explicitly excludes keys that only reach A via over. Without that unrelated stack state the chord gets first refusal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: AltGr branch ignores key reach
- confidence: sure

## A carry can land on the root after its destination view closes
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:41 (receive)
- scenario: Enter a view with a palette carry and start its ongoing preview. Remove that view while the pointer stays on the same DOM surface, then release. The pinned id resolves to the root, the in-flight lookup misses the old handle and the drop can run the root's immediate carry action at the release point. The original dispatcher receives no drop or leave.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pinned carry stores only a view id
- confidence: sure

## A painted cursor set by a resting gesture has no position
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:233 (changed)
- scenario: Move with a CSS cursor, stop, and let a held gesture's dwell change its active cursor to a painted cursor. The dispatcher notification applies the new override but never publishes the last pointer position. The CSS cursor is hidden and the painted state has no position until a pointer move or another full refresh.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous override skips pointer publication
- confidence: sure

## A timed long press runs on the root when its pressed view disappears
- where: packages/routing/src/interactions/dispatcher/channels/pointer.ts:118 (holdClock)
- scenario: Press and hold with a finger in a secondary view, then close the view before the timer fires. The callback restores a stale view id and the dispatch core falls back to the root. A root long-press or menu binding can act at world coordinates captured in the vanished view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: timer restores a view without validating its lifetime
- confidence: sure

## A multitouch release can end gestures on a different dispatcher
- where: packages/routing/src/interactions/dispatcher/channels/touchView.ts:20 (within)
- scenario: Start a two-finger gesture in a secondary view and remove that view while both fingers remain down. Lifting a finger restores the closed view id, so dispatch falls back to the root. The old handle misses its end and the root receives a multitouch end that can terminate another ongoing multitouch gesture there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pinned multitouch view lacks a dispatcher lifetime check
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
