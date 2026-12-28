## Replacing a drop preview can orphan a cleanup installed during teardown
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:65 (show)
- scenario: A custom preview's cleanup synchronously delivers another dragover on the same surface, for example when forwarding drag events from a host. While replacing A with B, ending A can install C and its cleanup. The outer show then replaces C's bookkeeping with B's without ending C. A later dragleave cleans up only B, leaving C's preview behind.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: replacement continues after reentrant cleanup without checking ownership
- confidence: sure

## An unmappable hover keeps an action cursor and trace from the old point
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:173 (hoverPainting.refresh)
- scenario: Hover over a draggable mark, then move into a region of the same surface where the documented clientToWorld callback returns null. The old grab override and live press prediction keep describing the mark. With no world point the cursor and trace should clear, as they do when the pointer leaves.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: missing mapping skips withdrawal of prior prediction
- confidence: sure

## A wheel routed elsewhere makes hover-off report the pre-drag hit
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:94 (hoverReports.leave)
- scenario: Hover a mark in the root, press and drag to empty space in the root with no held hover binding, then wheel over an inset while still held and leave the canvas. The stale sample needs refreshing at the last drag point. Instead factsAt uses the inset's route left by the wheel, and settle rejects that sample as belonging to another view. The root gets a hover-off reporting the old mark and coordinates instead of the last root hit and coordinates.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: stale hit sampled in ambient route instead of the pointer's route
- confidence: sure

## Carry fallback can send one view's hit and coordinates to a different view
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:65 (receive)
- scenario: Carry into a mapped view A where no ongoing binding takes it. Move over view B on the same element where clientToWorld returns null, then release without moving out of B. The unsuccessful move already overwrote pin.route with B but left pin.last in A. On drop the fallback restores B and runs its immediate binding with A's coordinates and body hit. B should not receive a drop described in A's coordinate space.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: saved route updated before successful point mapping
- confidence: sure

## A closed view's carry handle receives moves in the ambient view's coordinates
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:54 (receive)
- scenario: Start an ongoing carry in an inset using its own clientToWorld, remove the inset from the surface's live targets while its dispatcher still has the handle, and move or release over the surface. The branch explicitly sends to the old dispatcher, but restoreRoute has failed and event builds its world point and hit against whichever view is routed now. A handle retained after its view closes should finish using the last valid point it saw or be canceled. This concerns the old live handle, separate from the documented root fallback for fresh bindings.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: failed route restoration before mapping a pinned carry
- confidence: sure

## A stopped keystroke leaves a peer continuation attached to the document
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:57 (onBubble)
- scenario: Attach a keyboard first channel holding the keys and a keyboard page peer to the same surface. A focused child widget stops propagation of a shortcut the first channel declines. Each press schedules a once listener that never sees its event. Repeating the shortcut accumulates document listeners retaining the events and peer callbacks until some event of that type reaches the document. Detaching the channels does not withdraw these listeners.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: once listener relies on the event reaching document bubble for cleanup
- confidence: sure

## A nested surface's release can restore its hover-only ancestor's cursor
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:288 (released)
- scenario: Mount an outer dispatcher with pointer off and hover true, and a nested dispatcher on a child. Move onto the child, where the outer channel treats the pointer as having left, then click without moving. The outer document-level pointerup listener reaches releasedOver, which accepts the ancestor in the composed path. released repopulates last and queues an outer cursor prediction, even though the pointer is still on the nested surface. The ordinary hover option should keep the ancestor's prediction withdrawn there.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: hover-only release listener lacks the move listener's nested-surface ownership check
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

<!-- done: 7 findings, files read: 12 -->
