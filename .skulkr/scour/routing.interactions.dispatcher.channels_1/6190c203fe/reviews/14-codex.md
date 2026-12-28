## A carry can pair one view’s saved route with another view’s saved coordinates
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:65 (receive)
- scenario: An unclaimed carry enters view A, then moves into B where B's mapper returns null. The move saves B's route before discovering it has no point, leaving A's last event in the pin. Releasing at that unmappable point restores B and dispatches A's world coordinates and hit classification there. The fallback should route the saved event with the view that produced it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/carry.ts
- size: line
- cause: route updated before successful mapping
- confidence: sure

## Replacing a drop preview can lose the cleanup registered during the previous preview’s teardown
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:65 (show)
- scenario: A preview's returned cleanup synchronously triggers a new dragover on the canvas, such as when it switches the active drop surface and forwards the drag. The nested show installs its preview and cleanup. The outer show then overwrites both, or leaves the nested cleanup attached to the outer preview if the outer action has no cleanup. Each shown preview needs its own cleanup to run once.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
- size: function
- cause: replacement continues after reentrant cleanup
- confidence: sure

## A hover stays active when the pointer moves into an unmappable part of the surface
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:69 (hover)
- scenario: A SceneCanvas custom clientToWorld maps the drawing area and returns null in its margins. Move from a node whose hover opened a tooltip into a margin inside the same element. No pointerleave occurs, and hover returns before settling the owed off. The tooltip stays open until the pointer leaves the element or a later hover replaces it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: function
- cause: failed mapping skips hover teardown
- confidence: sure

## An unmappable point keeps the previous action’s cursor and live prediction
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:99 (idleCursor)
- scenario: Hover a resize affordance and move into a margin where the canvas's custom clientToWorld returns null. idleCursor returns undefined, so refresh retains the resize override and any live trace from the affordance. Pressing in the margin would have no mapped point. The override and prediction should clear there.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: failed mapping preserves prior prediction
- confidence: sure

## A synchronous hover action can invalidate the hit reused by cursor prediction
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:241 (reportMove)
- scenario: A hover action switches which affordances are active under the pointer, for example by opening handles around the hovered node through a synchronous overlay update. reports.hover samples before dispatching the action, and paint.refresh(true) uses that sample when the point and view are unchanged. The next real press hit-tests the updated overlay. The cursor can show the previous affordance or skip the new one until another refresh.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts, packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: function
- cause: hit cache survives synchronous hover dispatch
- confidence: sure

## A peer waiting for a stopped keystroke leaves its document listener installed
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:56 (onBubble)
- scenario: A keyboard-first holder declines a key and offers it to a page-mode peer. A focused widget stops propagation at the target. The one-shot document listener remains installed because document bubble never ran. Repeating those keystrokes accumulates listeners and their captured events, and unmounting the peers leaves them until a later key reaches document bubble.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
- size: function
- cause: one-shot removal depends on propagation
- confidence: sure

## A nested keystroke can consume the bubble listener waiting for an earlier keystroke
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:57 (onBubble)
- scenario: A keyboard-first holder declines a key and queues a page peer. The focused widget forwards a different key synchronously with dispatchEvent and lets the original continue. The forwarded key hits the one-shot listener and removes it even though the identity check fails. When the original key reaches document bubble, its page peer and every peer after it miss their turn.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
- size: function
- cause: listener expires before checking event identity
- confidence: sure

## A carry ending at an unmappable point reports the previous move’s modifiers
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:52 (receive)
- scenario: Carry over a mapped point with Shift up, move into an unmappable margin of the same surface, then hold Shift and release. The move cannot update pin.last. The terminal fallback spreads pin.last into the drop, so the receiving action sees Shift up and can commit the wrong modifier-dependent operation. The last mapped point is a valid fallback for the geometry, while modifiers should come from the terminal input.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/carry.ts
- size: function
- cause: cached event reused for terminal modifiers
- confidence: sure

## Pointer release can leave hover history in the view where the pointer last moved
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:83 (released)
- scenario: Move over view A, then press and release with the final pointerup in adjacent view B before a pointermove at the final position is delivered. The release channel routes to B and supplies its coordinates. With no unheard move, stale is false and released exits. A keeps its hover until the next move, and the next hover in B has no from hit for the release point. The release should settle the changed view and sample its own point.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: function
- cause: release sampling gated on unheard moves
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/holdClock.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/inView.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts

<!-- done: 9 findings, files read: 12 -->
