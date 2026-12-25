## Canceling an IME composition at the undo limit discards an older undo step
- where: packages/text-dom/src/overlayHistory.ts:109 (overlayHistory)
- scenario: After 200 distinct undo steps, start an IME composition that inserts provisional text and then cancel it so the original content returns. The provisional step evicts the oldest undo, and endCompose pops the provisional step without restoring the evicted entry. Canceling should leave all 200 previous undos available.
- evidence: read
- severity: low
- size: function
- cause: undo eviction before composition settles
- confidence: sure

## Clicking inside an editor in a closed shadow root commits the edit
- where: packages/text-dom/src/overlayListeners.ts:66 (listenToOverlay)
- scenario: Mount the editor in a closed shadow root and click within the open overlay to reposition the caret. The document capture listener sees the shadow host as the first visible element in the composed path. The scroll box does not contain that host, so the default outside-press handler commits instead of leaving the edit open.
- evidence: read
- severity: medium
- size: function
- cause: document capture cannot see inside closed roots
- confidence: sure

## An overflowing unwrapped paragraph shifts paragraphs of the opposite direction
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:203 (placeScrolled)
- scenario: Edit a narrow unwrapped box with auto direction and start alignment, containing a long English paragraph followed by a short Hebrew paragraph. The canvas puts the English start at the left box edge and the Hebrew start at the right box edge. Both overlay paths anchor the full expanded width from the first paragraph's left edge, so the Hebrew paragraph aligns at the far right of the English overflow.
- evidence: read
- severity: medium
- size: design
- cause: shared overflow anchor for paragraph-relative alignment
- confidence: sure

## Font hold can miss the glyphs drawn after case conversion
- where: packages/text-dom/src/overlayOpen.ts:27 (holdForFaces)
- scenario: Edit lowercase text with uppercase styling and a CSS font split into lowercase and uppercase subsets by unicode-range. If the lowercase subset is loaded but the uppercase subset is still pending, the check sees only the lowercase source sample and the overlay opens immediately. CSS draws uppercase glyphs, so the overlay can start in fallback and reflow even though the opening hold is enabled.
- evidence: read
- severity: low
- size: function
- cause: CSS font check uses source characters instead of displayed characters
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

<!-- done: 4 findings, files read: 12 -->
