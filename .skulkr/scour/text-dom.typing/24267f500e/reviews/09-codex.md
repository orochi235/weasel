## A clipped overlay loses the saved scroll offset when its content shrinks
- where: packages/text-dom/src/overlayScroll.ts:80 (rebase)
- scenario: Scroll a top-aligned clipped edit down, then enlarge the box so that the browser clamps its scroll, then shrink it again. The alignment base stays zero, so rebase never reapplies the saved offset. The clamp can also be recorded as user scroll by onScroll. The original offset should return when it is reachable again.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: rebase tracks alignment but skips changes in scroll range
- confidence: sure

## Reseeding an existing overlay with plain text appends to its previous contents
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)
- scenario: Seed a reusable edit element with "old" and then seed it with "new" using the default style, as the element reuse covered in overlaySeed.holder.test.ts permits. The bare-text path leaves "oldnew" in the editor. The run paths replace the old text.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: plain-text seed uses an append-only writer
- confidence: sure

## Small-caps normalization can turn a block's terminal BR into an extra source newline
- where: packages/text-dom/src/overlaySmallCaps.ts:174 (normalizeText)
- scenario: Edit small-caps text and let the browser produce a final block with newly typed lowercase text and a terminal BR, for example a final DIV containing a text node "hello" followed by BR. The source walk ignores the BR at the block's closing boundary. Normalization rewrites the text into small-caps pieces and writes that same BR as a literal LF, which the source walk now counts. With a seeded trailing break still marked as owned, the extra LF can reach the draft.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayLines.ts
- size: function
- cause: flat node rewriting counts BRs independently of the block line rule
- confidence: likely

## IME replacement skips the first-selected-character style used by typing and paste
- where: packages/text-dom/src/overlayTyping.ts:203 (onCompositionStart)
- scenario: Select text across two differently styled runs and replace it with Japanese IME input. When the browser inserts at the end of the preceding run, for example at an inline boundary, its style becomes the committed style. The composition route excludes noncollapsed selections, even though the insertText and paste routes apply the first selected character's style explicitly.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: composition routing has no selected-range replacement case
- confidence: likely

## Selection reads lose their caret inside shadow-root canvases
- where: packages/text-dom/src/ownDocument.ts:16 (selectionIn)
- scenario: Edit text on a SurfaceCanvas mounted inside an open shadow root. In Chromium the document selection can expose the shadow host as the range boundary. readSelectionOffsets rejects that boundary as outside the editor, so typing, style actions and caret reveal cannot read the current offset from it.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySelection.ts
- size: function
- cause: selection is looked up only at document scope
- confidence: likely

## Dialog focus is lost when styling text from a shadow-root control
- where: packages/text-dom/src/overlaySelection.ts:64 (writeRunsPreservingSelection)
- scenario: Use a button in a modeless styling dialog with its controls inside a custom element's shadow root. When adding the new selection focuses the edit overlay, document.activeElement previously identified the shadow host. If the dialog is inside the shadow root, the host fails inDialog and the control loses focus even though the same control in light DOM keeps it. The focus restoration path at line 88 has the same issue.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: focus and dialog ancestry checks stop at the shadow boundary
- confidence: likely

## Caret reveal uses the wrong endpoint at an RTL child boundary
- where: packages/text-dom/src/overlayScroll.ts:202 (lineEdge)
- scenario: Put the caret at the DOM boundary before an RTL run in an overflowing line. If the collapsed range has no box, the fallback uses the next child's physical left edge as its logical start even though the caret is at the right edge. It can scroll the opposite side into view.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: synthetic caret edges assume left-to-right text
- confidence: sure

## Explicitly displayed hidden-marked content disappears on rich paste
- where: packages/text-dom/src/pasteElements.ts:46 (isUndisplayed)
- scenario: Paste HTML containing visible text alongside a span with hidden and inline display:inline that overrides the browser's default hidden rule. The span's text is visible in the source but is skipped, and the adjacent imported text prevents the plain-text fallback from recovering it.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: hidden attribute is treated as stronger than explicit display
- confidence: sure

## The caret holder can consume a real break when the user deletes only the holder
- where: packages/text-dom/src/overlaySeed.ts:70 (edited)
- scenario: Paste text ending in a newline into an edit that opened without one, so the rewrite appends a second LF as a holder. Place the caret after that second LF and delete it alone. The remaining real LF is still marked as a holder and is dropped when reading the draft.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayTyping.ts
- size: design
- cause: holder state tracks a trailing LF by position alone
- confidence: likely

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts
packages/text-dom/src/ownDocument.ts
packages/text-dom/src/pasteElements.ts

<!-- done: 9 findings, files read: 8 -->
