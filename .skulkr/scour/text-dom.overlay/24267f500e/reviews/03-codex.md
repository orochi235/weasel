## Canceling a composition can permanently evict an undo step
- where: packages/text-dom/src/overlayHistory.ts:111 (overlayHistory)
- scenario: Fill the 200-step undo stack with separate edits, then start an IME composition that inserts provisional text and cancel it so the original text returns. The provisional step evicts the oldest entry and endCompose pops only the provisional entry. Canceling should preserve all 200 prior steps.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayHistory.ts
- size: function
- cause: history eviction is irreversible during provisional composition
- confidence: sure

## Mixed-direction paragraphs overflow from the wrong edge when wrapping is off
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:203 (placeScrolled)
- scenario: Edit a narrow unwrapped box with auto direction and start alignment containing a short English paragraph followed by a long Hebrew paragraph wider than the box. The English paragraph anchors the widened overlay at the left edge, so the Hebrew line ends at the widened right edge. Canvas layout aligns that paragraph's right edge to the node's original right edge. The clipped path also uses the English paragraph's anchor for the initial horizontal scroll.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayPlace.ts, packages/text-dom/src/overlayDirection.ts
- size: design
- cause: one horizontal anchor is shared by paragraphs with opposite alignment edges
- confidence: sure

## Deleting the LF from CRLF can leave a real line break displayed as a zero-width space
- where: packages/text-dom/src/overlayLines.ts:116 (walkOverlayNodes)
- scenario: Edit a plain CRLF document containing `a\r\nb`, then delete just the LF at the JavaScript caret offset between CR and LF. The CR stand-in still carries the CRLF marker and displays a zero-width space, while the walker restores it as a standalone CR and the canvas treats it as a hard break. The overlay joins the visible lines until the stand-in is rewritten.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayLines.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlayTyping.ts
- size: function
- cause: CRLF stand-in survives a native edit that removes its LF
- confidence: likely

## Font readiness checks miss glyphs introduced by text transform
- where: packages/text-dom/src/overlayOpen.ts:22 (holdForFaces)
- scenario: Edit lowercase source `abc` styled with uppercase transform and a CSS family whose unloaded face covers uppercase ASCII only. The loader checks the lowercase source. FontFaceSet.check can report ready because that sample matches no face, so the overlay reports loaded and shows fallback while the browser loads the uppercase glyphs it actually draws.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayOpen.ts
- size: function
- cause: CSS font loading samples source text before casing
- confidence: sure

## A closed shadow root makes internal presses look like outside presses
- where: packages/text-dom/src/overlayListeners.ts:65 (listenToOverlay)
- scenario: Mount the editor container in a closed shadow root and click in the text being edited to move its caret. The document capture listener receives the shadow host as the first visible entry in the composed path. The overlay scroll box does not contain that host, so the click commits the edit before it can move the caret.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayListeners.ts
- size: function
- cause: outside-press detection uses only the document's retargeted path
- confidence: sure

## Keyboard focus can leave editing chrome without committing the open edit
- where: packages/text-dom/src/overlayListeners.ts:53 (listenToOverlay)
- scenario: Tab from the contenteditable into a recognized toolbar field, then tab from that field into an unrelated form field. The first blur intentionally preserves the edit. The second focus transition reaches neither the overlay's blur listener nor the document's pointer listener, leaving the node editing while the user works elsewhere.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayListeners.ts
- size: function
- cause: focus exit is observed only on the overlay itself
- confidence: sure

## Undoing a deletion can lose the blank line held open before the deletion
- where: packages/text-dom/src/overlayEdits.ts:49 (createOverlayEdits)
- scenario: Type a trailing line break so the browser adds a caret holder, select all, and replace the selection. Undo restores the text and full selection, but the history snapshot trimmed the holder and the restore resets the holder record before writing. With a noncollapsed selection, the write does not re-add the holder, so the previously visible final blank line is lost.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayEdits.ts, packages/text-dom/src/overlayHistory.ts, packages/text-dom/src/overlaySeed.ts
- size: function
- cause: undo snapshots discard the caret holder without recording whether it existed
- confidence: sure

## Trailing spaces move right-aligned and centered unwrapped text
- where: packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:202 (placeScrolled)
- scenario: Edit a right-aligned unwrapped label containing `Total   `. The canvas aligns the width of the line after subtracting its hanging trailing spaces. The overlay uses CSS `white-space: pre`, which includes those preserved spaces in alignment, and anchors the box containing them. The visible word shifts left on entering edit mode and moves farther left when another space is typed. Center alignment applies half the shift.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayPlace.ts, packages/text-dom/src/overlayStyle.ts
- size: design
- cause: the overlay aligns preserved trailing spaces as part of the line width
- confidence: sure

## An input callback can transfer the edit before its latest undo step is recorded
- where: packages/text-dom/src/overlayEdits.ts:46 (createOverlayEdits)
- scenario: A host synchronously switches the overlay container from its onInput callback using React flushSync, for example moving the editor into a different pane when the text reaches a threshold. The outgoing overlay stashes its current content and history inside the callback. The history step is added to the outgoing history after the callback returns, so the new overlay shows the keystroke but cannot undo that step.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayEdits.ts
- size: line
- cause: draft notification runs before recording the input in history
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

<!-- done: 9 findings, files read: 12 -->
