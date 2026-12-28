## The cursor and live prediction survive a move to an unmappable point
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:173 (hoverPainting.refresh)
- scenario: Hover a resize affordance in a view whose clientToWorld returns null in its letterbox, then move into the letterbox without leaving the canvas. idleCursor returns undefined before updating the trace, and refresh keeps the resize override and the old press prediction where there is no routable press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmappable point leaves previous prediction installed
- confidence: sure

## Hover-off is deferred after entering an unmappable part of another view
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:69 (hoverReports.hover)
- scenario: Hover a node in view A, then move into view B where its clientToWorld returns null, such as in a letterbox. The early return precedes the cross-view check, so A gets no hover-off until a sample maps again or the pointer leaves the surface. A hover highlight can remain indefinitely while the pointer rests in B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-view settlement depends on successful world mapping
- confidence: sure

## A failed carry move can pair the last valid point with the wrong view
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:65 (carryInput.receive)
- scenario: A carry enters view A at a valid point and no action takes a handle. It then moves into view B where clientToWorld returns null and is released there. The failed move overwrites the saved route with B but keeps A's event. The final fallback can dispatch A's coordinates and hit classification in B, although the last mapped point was in A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: route advances independently of last valid event
- confidence: sure

## Replacing a drop preview can lose another preview's cleanup
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:65 (dropPreview.show)
- scenario: Preview A returns a cleanup that synchronously dispatches a dragover for C, for example through a host listener it notifies. While replacing A with B, end runs A's cleanup and the nested show installs C and its cleanup. The outer show then overwrites the tracked preview with B. If B returns cleanup, it overwrites C's cleanup too, leaving C's preview installed even after drag end.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reentrant cleanup can install a preview during replacement
- confidence: sure

## Stopped keydowns accumulate deferred peer listeners
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:56 (onBubble)
- scenario: A canvas shares a capture-phase keyboard dispatcher and a page-phase peer. The capture dispatcher declines an unbound key and queues the peer, then a focused widget stops propagation before the document. Each such keydown adds a document listener that remains registered until an event of that type reaches the document, even if both dispatchers are detached. A widget that consistently stops keydowns can accumulate these listeners and their captured events without a bound.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: once listener lifetime depends on reaching document bubble
- confidence: sure

## Hover-off ignores the modifier flags on the actual pointer leave
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:305 (hoverCursorInput.onLeave)
- scenario: Start hovering a canvas with a modifier held while another window has focus, then release that modifier in the other window and move straight off the canvas. The hover channel can miss that keyup, but the pointerleave carries the current flags. onLeave uses the stored hover flags instead, so a plain hover-off can route as a modified hover-off. hoverReports already accepts current modifiers separately from the sampled hit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: leave discards current event modifiers
- confidence: sure

## A drop can be refused before its readable text is materialized
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:122 (ingestInput.onDrop)
- scenario: A host accepts a dragged image with an accompanying text URL. Its Action.enabled allows pending drag previews while the image is withheld, then requires a supported URL once the image is readable. Dragover accepts the payload while the image is pending. At drop, captureDrop supplies the actual file but still represents the URL as pending. onDrop gets no winner and returns before drop.read can obtain the URL that would make dispatch succeed.
- evidence: read
- severity: low
- fix:
- size: design
- cause: definitive acceptance uses pending string data
- confidence: sure

## A retained carry handle gets coordinates from another view after its view closes
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:56 (carryInput.receive)
- scenario: A carry starts an ongoing action in a zoomed inset, then the host removes the inset from its live targets while the old dispatcher still has the handle. The next carry move or drop enters the closed-view branch. restoreRoute leaves the previous route intact, so now() maps and classifies the event in that other view before sending it to the old handle. The handle can jump or commit at the wrong point. The root fallback for a new recipient is allowed, but this branch deliberately continues the old handle, whose last valid inset sample is still available.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closed-route continuation remaps through the ambient route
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

<!-- done: 8 findings, files read: 12 -->
