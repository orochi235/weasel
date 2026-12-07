## A caret holder can be committed as an extra newline after a seeded trailing break
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)
- scenario: Open a node containing `abc\n`, put the caret on its existing trailing break, and insert another newline through native editing. When the browser represents the result as `abc\n\n\n` including its final caret holder, `edited` leaves `ownBreak` true because the result still ends in a break. The draft keeps all three newlines instead of the two belonging to the node.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayEdits.ts
- size: design
- cause: trailing-break ownership tracks the seed instead of the current holder
- confidence: likely

## Rewriting text can turn a lone trailing carriage return into CRLF in the overlay
- where: packages/text-dom/src/overlaySeed.ts:70 (seedOverlay)
- scenario: Open a node containing `abc\r` at its end, paste `x`, and undo. The undo writer restores the trailing CR and adds a synthetic LF. On the next native edit earlier in the text, normalization rereads the CR and holder as CRLF and renders the CR as zero-width. The restored trailing break and holder should display as two separate breaks so there is an empty line for the caret.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synthetic LF participates in source CRLF detection
- confidence: sure

## Caret reveal leaves part of a large styled caret outside the scroll box
- where: packages/text-dom/src/overlayScroll.ts:78 (overlayScroll.reveal)
- scenario: A clipped rich-text node has a 16 px base font and a 48 px run. Move the caret into that run near the bottom of a viewport tall enough to show it. When the caret center is 12 px above the bottom, the base line-height estimate can fit inside the viewport even though the caret's measured rectangle extends past it. Reveal leaves the bottom of the caret clipped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal uses the node line height for every caret
- confidence: sure

## Styling from a native dialog can steal its focus
- where: packages/text-dom/src/overlaySelection.ts:83 (restoreOverlayFocus)
- scenario: Open a native non-modal `<dialog>` with `show()` and click a color preset button inside it that applies a style to the selected text. The active button is outside any explicit `[role="dialog"]` and is not a text entry, so the helper focuses the overlay and moves the selection. The dialog control should retain focus while the dialog is open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dialog detection requires an explicit ARIA role
- confidence: sure

## Shift+Enter drops an armed style in ordinary text
- where: packages/text-dom/src/overlayTyping.ts:133 (typingHandlers)
- scenario: In a plain run, toggle Bold at a collapsed caret, press Shift+Enter, then type on the new line. The ordinary line-break path leaves insertion to the browser, which has no armed patch. When the caret advances, the patch no longer applies there, so typing continues in the old style. The same action in a hard-break stand-in writes the break with the armed patch and preserves the style for subsequent typing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the stand-in path applies armed styling to a line break
- confidence: sure

## Small caps shrink an entire titlecase expansion when only part should shrink
- where: packages/text-dom/src/overlaySmallCaps.ts:34 (smallCapsPieces)
- scenario: Open `ßeta` with `capitalize` and synthetic small caps. The canvas titlecases the first source character into `Ss` and draws the first S at full size and the second at small-cap size. Both output letters map to the same source offset, so the overlay marks the source ß as small and uses CSS uppercase to draw both letters at the reduced size.
- evidence: read
- severity: low
- fix:
- size: design
- cause: one size flag per source character collapses mixed-size case expansions
- confidence: sure

## Each keystroke re-segments the same word prefixes across all capitalized small-caps runs
- where: packages/text-dom/src/overlaySmallCaps.ts:30 (smallCapsPieces)
- scenario: Edit a long text node with synthetic small caps and capitalize, after pasting formatted text with thousands of alternating emphasis spans. Every input normalizes all those spans. For each one it sends the full text before that span through word segmentation again, so doubling the run count at the same run size makes roughly four times as much text pass through segmentation on the input path.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text/src/runs/textTransform.ts
- size: design
- cause: per-run capitalization recomputes every preceding word boundary
- confidence: sure

## An unspecified text language makes the overlay use the host page's casing rules
- where: packages/text-dom/src/overlayStyle.ts:34 (applyOverlayStyle)
- scenario: Embed the editor under `lang="tr"` and edit a node with no language, text `istanbul`, and uppercase transform. The canvas's locale-independent case mapping draws `ISTANBUL`. Removing the overlay's language attribute lets CSS inherit Turkish and draw `İSTANBUL`, changing the text's appearance on entry into editing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the DOM inherits a language that canvas layout never receives
- confidence: sure

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts

<!-- done: 8 findings, files read: 6 -->
