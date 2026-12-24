## Hover leave can use a modifier that was already released
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:231 (leave)
- scenario: Move over an object with Shift down, start a drag in a view without held-hover bindings, release Shift while still dragging, then leave the canvas. The leave path sends the old Shift state from the cached hit, so a plain hover-leave binding cannot clean up. The off event should use the modifiers at exit while retaining the previous hit as its origin.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: function
- cause: Off events reuse cached hit modifiers
- confidence: sure

## Synchronous preview teardown can leave a preview installed after detach
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:58 (show)
- scenario: A drop preview callback mounts an indicator and synchronously triggers a surface change that detaches its dispatcher, then returns the indicator cleanup. Detach calls end before the callback returns, so it sees no cleanup. The returning callback installs cleanup on the detached channel and the indicator survives.
- evidence: read
- severity: medium
- size: function
- cause: Cleanup registered after synchronous teardown
- confidence: sure

## A deferred page keyboard peer loses its turn to a later peer
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:37 (passOn)
- scenario: On a shared surface, a capture-phase keyboard holder declines a chord. The next peer uses page mode and has a binding for the chord, as does the peer after it. The page peer queues its turn for document bubble, but passOn immediately offers the event to the later peer during capture. The later peer can take it before the earlier peer or a focused widget gets its turn.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: Deferred peer handoff is treated as a decline
- confidence: sure

## A canceled pointer can leave an outside-hover entry behind
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:256 (moved)
- scenario: A captured touch moves outside the canvas and then the browser cancels the pointer. Its ID stays in outside after cancellation because the cancellation listener never reaches this channel and no pointerup follows. Repeated canceled touches with fresh pointer IDs grow the set until detach.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: function
- cause: Outside tracking has no cancellation path
- confidence: sure

## A materializing drop can cross into a replacement view
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:126 (onDrop)
- scenario: Drop text on a view whose stable ID is reused for a new document before DataTransferItem.getAsString completes. The ID still passes hasView, so dispatch uses the replacement view's dispatcher and context with the original view's world coordinates. The pending drop should be discarded when its destination is replaced.
- evidence: read
- severity: medium
- size: function
- cause: Pending drop stores view ID without destination identity
- confidence: likely

## Drop preview ignores changes to items supplied by the binding
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:25 (shownWith)
- scenario: A drop binding's params thunk substitutes an already-loaded image file, and application state switches that substitution to a different PNG while the drag is stationary. immediateRunParams lets the binding's items override the drag's pending items. The preview receives the first real file, but comparing only kind and MIME suppresses the update when the second file is selected.
- evidence: read
- severity: low
- size: function
- cause: Materialized binding params treated as pending drag flavors
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts
packages/routing/src/interactions/dispatcher/channels/keystroke.ts

<!-- done: 6 findings, files read: 12 -->
