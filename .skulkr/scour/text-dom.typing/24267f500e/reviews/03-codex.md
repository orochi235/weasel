## Pasting a single trailing newline can retain an extra newline
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay, edited)
- scenario: Open a node containing `abc\n\n`, select all, and paste plain text `abc\n`. The manual write appends a caret holder, making the DOM read as `abc\n\n`. Since that equals the original text, `edited` sets `ownBreak` and the draft keeps both newlines. It should contain the single newline from the clipboard.
- evidence: read
- severity: medium
- size: function
- cause: matching seed text overrides a known caret holder
- confidence: sure

## Focus restoration pulls focus out of native dialogs
- where: packages/text-dom/src/overlaySelection.ts:83 (restoreOverlayFocus)
- scenario: An editor uses an open native dialog as its color picker and a button inside it applies a style at a collapsed caret. A modeless dialog's button loses focus to the overlay because only an explicit ARIA dialog role is checked. The picker should retain focus as it does for the same markup with `role="dialog"`.
- evidence: read
- severity: low
- size: line
- cause: dialog detection relies on an explicit role attribute
- confidence: sure

## A selection rewrite steals focus from a dialog before focus restoration runs
- where: packages/text-dom/src/overlaySelection.ts:65 (writeRunsPreservingSelection)
- scenario: Select a word and apply a live color change from a focused button in a modeless `role="dialog"` picker. The run rewrite calls `selectOffsets`, and Chromium can focus the contenteditable when its range is added. The later dialog check sees the overlay already focused. The picker should retain focus while the selection is restyled.
- evidence: read
- severity: medium
- size: function
- cause: selection restoration bypasses the dialog focus exemption
- confidence: likely

## Caret reveal uses the node's line height for larger styled text
- where: packages/text-dom/src/overlayScroll.ts:79 (overlayScroll, reveal)
- scenario: In a clipped box with 16px base text and a 48px run, move the caret into the large run near the bottom edge. Its midpoint and the estimated base-height rectangle can both fit even while the lower part of the caret is clipped and the box has more room to scroll. Reveal should account for the actual caret height.
- evidence: read
- severity: medium
- size: function
- cause: caret bounds estimated from the node's base line height
- confidence: sure

## Solid fill opacity disappears on entering text edit mode
- where: packages/text-dom/src/overlayStyle.ts:21 (applyOverlayStyle)
- scenario: Edit a node whose solid red fill has `opacity: 0.25`. The renderer multiplies the color alpha by that opacity, but the overlay sets the CSS color to opaque red. The glyphs should retain the same translucency during editing.
- evidence: read
- severity: medium
- size: function
- cause: CSS color takes the paint color without its opacity
- confidence: sure

## An untagged node inherits the page's case-mapping language during editing
- where: packages/text-dom/src/overlayStyle.ts:34 (applyOverlayStyle)
- scenario: Mount the editor under `lang="tr"` and edit a node with no language and `textTransform: 'uppercase'` containing `i`. Canvas layout uses a language-independent mapping to `I`, while the overlay inherits Turkish and draws `İ`. Editing should use the node's resolved casing behavior.
- evidence: read
- severity: medium
- size: line
- cause: removing lang makes CSS inherit the host language
- confidence: sure

## IME input can join the wrong run at a style boundary
- where: packages/text-dom/src/overlayTyping.ts:181 (typingHandlers, onCompositionStart)
- scenario: Place the caret at text offset zero inside a bold run immediately following a regular run. Plain typing at that DOM position is routed through the regular run to the left. Start a Japanese IME composition at the same position without arming a style. The browser can insert in the bold span, and composition end only normalizes caps because no armed style was captured. The committed characters should join the same run as ordinary typing at that caret.
- evidence: read
- severity: medium
- size: function
- cause: composition only captures a style when a patch is armed
- confidence: likely

## An internal drag move can take two undo steps
- where: packages/text-dom/src/overlayTyping.ts:129 (typingHandlers, onBeforeInput)
- scenario: Drag a selected word from one end of the editable text to the other. For a browser that emits `deleteByDrag` followed by `insertFromDrop`, the deletion records one history step and the drop records another. The first Undo only removes the dropped word, leaving it absent until a second Undo restores it at the source. The drag should undo as one move.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayHistory.ts, packages/text-dom/src/overlayTyping.ts
- size: design
- cause: source deletion and destination insertion are recorded independently
- confidence: sure

## An undo-created caret holder can collapse a standalone carriage return
- where: packages/text-dom/src/overlaySmallCaps.ts:108 (normalizeSmallCaps, normalizeText)
- scenario: Start with text ending in a lone CR and the caret at the end, type a letter, and undo. The history rewrite restores the standalone CR and appends a display-only LF as a caret holder. Next type into the first line. Normalization reads that holder as source text, sees CRLF, and replaces the CR's visible break with a zero-width space. The standalone CR should still break before the separate holder.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlaySeed.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: CRLF lookahead also consumes the display-only LF
- confidence: sure

## Element-boundary selections can reveal the center of the whole text block
- where: packages/text-dom/src/overlayScroll.ts:139 (caretRect)
- scenario: In a clipped plain-text overlay with many lines in one text node, a forward select-all range ends at the overlay element after that child. The collapsed range at this element boundary can have an empty rect. The fallback then measures the overlay itself and reveal scrolls toward its midpoint, even though the selection focus is at the end of the last line.
- evidence: read
- severity: medium
- size: function
- cause: text children fall back to their parent box instead of their boundary caret
- confidence: likely

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts

<!-- done: 10 findings, files read: 6 -->
