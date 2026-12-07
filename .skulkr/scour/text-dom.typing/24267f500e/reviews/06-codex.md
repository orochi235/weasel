## Recreating the text of a seeded paragraph can save a synthetic newline
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)
- scenario: Start with "one\n\n", select all and type "one", then press Shift+Enter once. Chromium supplies its extra caret-holder newline, so the DOM reads "one\n\n" again. The equality check marks the holder as original text and the edit retains two newlines, although the user entered one.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayEdits.ts
- size: design
- cause: text equality used as newline provenance
- confidence: sure

## Styling can move focus out of an open dialog
- where: packages/text-dom/src/overlaySelection.ts:63 (writeRunsPreservingSelection)
- scenario: Select text, then adjust its color with a focused range input inside a Chromium dialog. The rewrite restores the contenteditable selection because a slider is not text entry. Programmatically placing the selection inside the editing host can focus it before restoreOverlayFocus gets a chance to honor the dialog exception. At a collapsed caret, the rewrite is skipped, but restoreOverlayFocus also misses native nonmodal dialogs with no explicit role attribute.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inconsistent dialog checks across focus paths
- confidence: likely

## Caret reveal can alternate between opposite edges of an oversized line
- where: packages/text-dom/src/overlayScroll.ts:79 (overlayScroll.reveal)
- scenario: Edit a middle line with a 40 px line height inside a 20 px clipping box, with no inset and room to scroll both ways. At y=10, reveal aligns the line's top and puts the caret midpoint at y=20. The next reveal aligns its bottom and puts the midpoint at y=0. Successive keystrokes can bounce the box between the two positions while the caret remains on the same line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both reveal branches require a line to fit
- confidence: sure

## Synthetic small caps lose the transformed dotted I in Turkish
- where: packages/text-dom/src/overlaySmallCaps.ts:58 (writeSmallCaps)
- scenario: Set lang to "tr", textTransform to "lowercase", and use synthetic small caps on decomposed dotted I ("I\u0307"). Canvas lowercasing maps the pair to i and small caps draws a single reduced İ. The overlay uses that map only to size the source I, applies uppercase to the original I, and leaves the unconsumed combining dot in a separate full-size piece.
- evidence: read
- severity: low
- fix:
- size: design
- cause: transformed glyphs discarded after source classification
- confidence: sure

## Synthetic small caps shrink the full-size initial of a titlecase expansion
- where: packages/text-dom/src/overlaySmallCaps.ts:33 (smallCapsPieces)
- scenario: Capitalize a word beginning with ß in a face with synthetic small caps. The canvas titlecases ß to Ss, then draws a full-size S and a reduced S. Both output letters map to the same source offset, so the overlay reduces the whole ß span and draws two reduced letters.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mixed output sizes collapsed to one source flag
- confidence: sure

## Wrapped Thai text changes line count when editing opens
- where: packages/text-dom/src/overlayStyle.ts:52 (applyOverlayStyle)
- scenario: Open a wrapped Thai note such as "ภาษาไทยภาษาไทย" in a box narrower than the whole string but wide enough for a word. The canvas uses default UAX #14 with no dictionary tailoring and keeps the unspaced letters together. The browser's normal CSS wrapping uses Thai word segmentation, so the overlay can show multiple lines where the canvas has one.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: different line-break algorithms
- confidence: likely

## Undoing a text drag can leave the dragged text missing
- where: packages/text-dom/src/overlayTyping.ts:128 (typingHandlers.onBeforeInput)
- scenario: Move a selected word elsewhere in the same overlay by dragging it. The browser sends deleteByDrag for the source removal and insertFromDrop for the insertion. The former records a delete step, and the latter records a separate step. A single Undo stops between them, leaving the word missing from both places instead of restoring it to its source.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayHistory.ts
- size: design
- cause: drag deletion and insertion recorded independently
- confidence: sure

## Cancelling an IME composition can erase redo history
- where: packages/text-dom/src/overlayTyping.ts:102 (typingHandlers.edited)
- scenario: Undo an edit, then start a Japanese IME composition that inserts provisional text and cancel it so the overlay returns to the post-Undo text. Each composing input still calls onEdited, which records the provisional content and clears redo. Cancelling leaves the previous edit unavailable for Redo even though the composition changed no committed text.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayEdits.ts, packages/text-dom/src/overlayHistory.ts
- size: design
- cause: provisional composition mutations recorded as edits
- confidence: sure

## IME typing at a run boundary can inherit the following run's style
- where: packages/text-dom/src/overlayTyping.ts:190 (typingHandlers.onCompositionEnd)
- scenario: Put the caret at offset 0 of the italic span in plain "ab" followed by italic "cd", with no style armed, then compose a Japanese character there. If the browser inserts into that span, composition end leaves the character italic. Ordinary insertText at the exact same DOM position uses typeThrough and inserts plain text from the preceding run, which is also the style published at the caret.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: composition bypasses run-boundary style routing
- confidence: likely

## Capitalized small caps repeatedly segment the entire preceding text
- where: packages/text-dom/src/overlaySmallCaps.ts:30 (smallCapsPieces)
- scenario: Open or type into a long imported note with capitalize, synthetic small caps, and thousands of short alternating bold and plain runs. Each run passes the entire prefix to transformRunTexts, whose capitalize path segments all of that text again. A regular keystroke renormalizes every run and repeats the quadratic work even when the DOM already has the right pieces.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text/src/runs/textTransform.ts
- size: design
- cause: case context recomputed from each growing prefix
- confidence: sure

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts

<!-- done: 10 findings, files read: 6 -->
