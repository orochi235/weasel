## Canceling composition at the undo limit discards an earlier undo step
- where: packages/text-dom/src/overlayHistory.ts:111 (overlayHistory)
- scenario: After 200 separate edit steps, start an IME composition that inserts provisional text, then cancel it so the original content returns. The provisional step evicts the oldest step. Ending the composition pops the provisional step and leaves only 199 of the original 200 steps. Canceling the composition should preserve the original undo history.
- evidence: read
- severity: low
- size: function
- cause: provisional composition evicts committed history
- confidence: sure

## An unrelated drop can merge with an earlier drag deletion
- where: packages/text-dom/src/overlayHistory.ts:35 (joins)
- scenario: Move selected text from the overlay to another editable target that accepts the move without ending the edit. The source receives deleteByDrag. Then drop different text into the overlay. The history joins the new insertion to the earlier deletion, even after the caret has moved. Undoing the new drop also restores the text moved out during the previous drag. Each gesture should have its own undo step.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayListeners.ts, packages/text-dom/src/overlayTyping.ts
- size: design
- cause: drag and drop are paired by edit kind alone
- confidence: likely

## Keyboard focus can leave editor chrome without ending the edit
- where: packages/text-dom/src/overlayListeners.ts:81 (listenToOverlay)
- scenario: Move focus from the overlay to a formatting input accepted by isEditorChrome, then Tab from it into an unrelated control. The first blur is intentionally ignored, and the second never reaches the overlay listener. With no outside pointer press, the edit stays open even though focus has left both the overlay and its chrome.
- evidence: read
- severity: medium
- size: function
- cause: blur is observed only on the overlay
- confidence: sure

## An unwrapped paragraph can align to the wrong edge when another paragraph overflows
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:203 (placeScrolled)
- scenario: With bidi installed, edit a 100 px wide node with wrap disabled, direction auto and alignment start. Give it a wide English paragraph followed by a short Hebrew paragraph. The overlay widens to the English paragraph and anchors that width on the left. CSS aligns the Hebrew paragraph at the widened right edge, while layoutRuns aligns it at the node's right edge. A clipped overlay opens with the Hebrew text shifted past that edge.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayDirection.ts
- size: design
- cause: one expanded alignment box serves paragraphs with different anchors
- confidence: sure

## A transformed glyph can miss the opening font wait
- where: packages/text-dom/src/overlayOpen.ts:23 (holdForFaces)
- scenario: Use an unloaded CSS font face whose unicode-range covers uppercase Latin, and open a lowercase label with textTransform uppercase. The raw lowercase sample does not match the face, so the font check can pass and release the overlay immediately. CSS renders uppercase glyphs and only then starts loading the face, so the overlay can initially render and measure fallback glyphs despite the configured wait.
- evidence: read
- severity: low
- size: function
- cause: font check samples source characters instead of rendered characters
- confidence: likely

## Trailing spaces shift the ink of an unwrapped aligned line
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:202 (placeScrolled)
- scenario: Open an unwrapped right-aligned English label containing `Total   `, or type the spaces during the edit. The overlay uses CSS preformatted text, which includes the preserved spaces in the line width for alignment. The canvas excludes the trailing spaces from the aligned ink width, so the overlay moves the visible word left while the canvas keeps it at the right edge.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayStyle.ts
- size: design
- cause: CSS pre and the canvas apply different trailing-space alignment
- confidence: sure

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

<!-- done: 6 findings, files read: 12 -->
