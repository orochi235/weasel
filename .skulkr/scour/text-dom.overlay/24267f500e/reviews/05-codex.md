## Canceling IME composition at the undo limit loses an earlier undo step
- where: packages/text-dom/src/overlayHistory.ts:111 (overlayHistory.after)
- scenario: Fill the 200-step undo history, start an IME composition that inserts provisional text, then cancel it so the original content returns. The provisional step evicts the oldest undo entry. Canceling pops the provisional step and restores redo but leaves only 199 of the original undo entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: provisional steps evict permanent history entries
- confidence: sure

## Undo can combine a drag out of the overlay with a later unrelated drop
- where: packages/text-dom/src/overlayHistory.ts:36 (joins)
- scenario: Drag selected text to a different editable surface so the overlay receives deleteByDrag but no insertFromDrop. If the edit stays open, for example when that surface is editor chrome, drop separate text into the overlay later without typing in between. The deletion leaves an open drag step even after selection moves, so Undo of the unrelated drop also restores the text dragged out.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drop grouping has no drag lifetime or identity
- confidence: likely

## Moving the editor from an input callback can lose the keystroke's undo step
- where: packages/text-dom/src/overlayEdits.ts:46 (createOverlayEdits)
- scenario: A React host uses the documented onInput callback and synchronously swaps the editor's container on a keystroke, for example by flushing a layout update. The old overlay's cleanup snapshots history through stashCarry before history.after records the keystroke. The replacement carries the new text and the pre-keystroke history, so Undo skips the keystroke or does nothing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: external notification precedes history recording
- confidence: sure

## A narrow unwrapped overlay cannot align mixed-direction paragraphs to the same edges as the canvas
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose)
- scenario: Open a narrow unwrapped box with direction auto, start alignment, a long English paragraph and a second Hebrew paragraph. The canvas starts the English paragraph at the box's left edge and ends the Hebrew paragraph at its right edge. The overlay grows to the English line's width and anchors that wider box by the first paragraph's left edge, so the Hebrew paragraph ends beyond its canvas position. The same shared-width calculation at line 203 affects the scrolling path.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: paragraphs with different alignment edges share one oversized box and anchor
- confidence: likely

## Font holding tests the source letters when CSS draws transformed letters
- where: packages/text-dom/src/overlayOpen.ts:31 (holdForFaces)
- scenario: Edit a node with lowercase English source, uppercase textTransform, and a CSS webfont split into lowercase and uppercase unicode-range faces. If the lowercase face is already loaded, the probe can declare the overlay loaded while the browser still needs the uppercase face for the visible text. The editor shows fallback glyphs and reflows on font arrival despite enabling the font hold.
- evidence: read
- severity: low
- fix:
- size: function
- cause: font-load samples omit casing transformations
- confidence: likely

## Files read

packages/text-dom/src/overlayDirection.ts
packages/text-dom/src/overlayDraft.ts
packages/text-dom/src/overlayEdits.ts
packages/text-dom/src/overlayFollow.ts
packages/text-dom/src/overlayFrame.ts
packages/text-dom/src/overlayHistory.ts
packages/text-dom/src/overlayHolder.ts
packages/text-dom/src/overlayLanding.ts
packages/text-dom/src/overlayLines.ts
packages/text-dom/src/overlayListeners.ts
packages/text-dom/src/overlayOpen.ts
packages/text-dom/src/overlayPlace.ts

<!-- done: 5 findings, files read: 12 -->
