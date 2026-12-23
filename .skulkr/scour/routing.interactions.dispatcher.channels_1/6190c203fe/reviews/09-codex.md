## Canceled touch pointers accumulate in the hover channel

- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:256 (hoverCursorInput.moved)
- scenario: Drag a finger outside the canvas while the canvas has pointer capture, then let the browser cancel the contact. The outside move stores the touch ID in `outside`. The pointer-cancel path does not call `released` or clear that ID, and a later touch usually has a different ID. Repeating the sequence on a mounted canvas grows the set with IDs that can no longer return.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: outside tracking retires released contacts but misses canceled contacts
- confidence: sure

## A drop can land in a replacement view with the old view’s coordinates

- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:126 (ingestInput.onDrop)
- scenario: Drop external text into a view, then replace the view with another dispatcher using the same view ID before the browser delivers the text through `getAsString`. The ID still passes `hasView`; dispatch uses the replacement view and the world point computed for the removed view. The same drop is discarded when the old view is removed without an immediate replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous continuation validates the view ID without validating its dispatcher
- confidence: sure

## Synchronous teardown during preview creation leaves the preview active

- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:58 (dropPreview.show)
- scenario: A preview publishes to a host overlay store and returns a function that removes the overlay. If a synchronous store subscriber tears down the surface during that publication, teardown calls `end` before the removal function is assigned. When the preview returns, `show` stores that function in the disposed channel, which no longer receives events that can remove the overlay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview ownership is not checked again after invoking the callback
- confidence: sure

## Autorepeat rewrites the key that pointer arrival should replay

- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:95 (keyboardInput.onKeyDown)
- scenario: Hold the US keyboard's `1` key while outside a surface, then hold Shift long enough for another repeat and move onto the surface. The repeat for `Digit1` reports `!` and overwrites the stored down event. An over-scoped key-held binding for the original `1` with Shift now receives a replay for `!`. Whether it matches changes depending on whether an autorepeat occurred before the pointer arrived.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated keydowns replace the recorded initial key identity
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
<!-- done: 4 findings, files read: 12 -->
