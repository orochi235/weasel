## Reflow-driven scroll clamping overwrites the user's scroll offset
- where: packages/text-dom/src/overlayScroll.ts:65 (overlayScroll.rebase)
- scenario: Open bottom-aligned clipped text with a vertical scroll range of 100 and scroll up to 40. Resize the box so the scroll range shrinks to 20. The requested scroll position of −40 clamps to zero and is saved as an offset of −20. Restore the original box size and the overlay scrolls to 80 instead of returning to 40, even though the user did not scroll in between.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: programmatic scroll clamping is recorded as user scroll
- confidence: sure

## Caret reveal uses the center of an entire run at an element boundary
- where: packages/text-dom/src/overlayScroll.ts:138 (caretRect)
- scenario: In a clipped overlay with one run wrapping across many lines, select all after interacting with the overlay. A forward selection can end at the overlay's last child boundary. A collapsed range there has no glyph rect, so the fallback uses the midpoint of the wrapped run's bounding box. Reveal can scroll to the middle of the text while the selection focus at the end stays offscreen.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: element bounding-box center substitutes for a boundary point
- confidence: likely

## Pasting one fewer trailing newline can leave the document unchanged
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay.edited)
- scenario: Open text containing `a\n\n`, select all, and paste plain text containing `a\n`. The paste rewrite appends a caret holder and correctly sets ownBreak false. Its subsequent edited callback sees the same raw string as the seed and resets ownBreak to true, so the draft keeps both newlines instead of saving the pasted single newline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySeed.ts
- size: function
- cause: source and caret-holder provenance inferred from raw text equality
- confidence: sure

## Styling from a native dialog can steal focus from its controls
- where: packages/text-dom/src/overlaySelection.ts:83 (restoreOverlayFocus)
- scenario: A consumer uses an open non-modal HTML dialog as editor chrome. A focused slider inside it applies a style. With no explicit role on the dialog, the focus check misses its implicit dialog role and focuses the overlay, so subsequent arrow keys move the text caret instead of stepping the slider.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySelection.ts
- size: line
- cause: dialog detection relies on an explicit ARIA role
- confidence: sure

## Synthetic small caps can undo the run's lowercase transform incorrectly
- where: packages/text-dom/src/overlaySmallCaps.ts:58 (writeSmallCaps)
- scenario: In a German run with lowercase and synthetic small caps, a source capital sharp S (`ẞ`) lowers to `ß` and then becomes two small capitals (`SS`) on the canvas. The overlay correctly assigns the source character to a small piece, but CSS uppercases the original `ẞ` directly and draws a single `ẞ`.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySmallCaps.ts, packages/text-dom/src/domOffsets.ts, packages/text-dom/src/domRuns.ts
- size: design
- cause: the piece's uppercase declaration replaces the source transform
- confidence: sure

## The overlay ignores solid text paint opacity
- where: packages/text-dom/src/overlayStyle.ts:21 (applyOverlayStyle)
- scenario: Edit a label with solid black paint at opacity 0.5. The canvas applies the paint alpha, while the overlay assigns opaque black to CSS color and the label darkens as soon as editing starts.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayStyle.ts
- size: function
- cause: only the color field of solid paint is used
- confidence: sure

## A host page language changes casing for an untagged text node
- where: packages/text-dom/src/overlayStyle.ts:34 (applyOverlayStyle)
- scenario: On a Turkish host page, edit an untagged text node containing `i` with uppercase enabled. The canvas's untagged case mapping yields `I`. Removing the overlay's lang attribute lets CSS inherit Turkish and display `İ`, so the label can change glyph and width on entry to editing.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayStyle.ts
- size: line
- cause: unset content language inherits the host locale in CSS
- confidence: sure

## A line break spends armed formatting only inside a break stand-in
- where: packages/text-dom/src/overlayTyping.ts:133 (typingHandlers.onBeforeInput)
- scenario: Arm bold at a caret in an ordinary unbolded text run and press Shift+Enter. The browser inserts the line break without the armed style, moving the caret so the following input no longer receives it either. Pressing Shift+Enter with the caret inside a hard-break stand-in uses typeThrough and gives the inserted newline the armed style.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayTyping.ts
- size: function
- cause: the armed line-break path is gated on the DOM representation
- confidence: sure

## Copying and pasting an overlay's hard break loses its source character
- where: packages/text-dom/src/overlayTyping.ts:110 (typingHandlers.onPaste)
- scenario: Copy text spanning a U+2028 line separator from the overlay and paste it at another caret in the same edit. The browser copies a stand-in that displays LF, and the paste path uses the general clipboard parser, which ignores the stand-in's source code. The pasted text cannot recover U+2028, though reading the original edited runs restores it.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts, packages/text-dom/src/overlayListeners.ts
- size: design
- cause: clipboard round trip bypasses the break stand-in decoder
- confidence: likely

## Caret reveal can leave larger styled text clipped
- where: packages/text-dom/src/overlayScroll.ts:79 (overlayScroll.reveal)
- scenario: Move into a 48px run inside a clipped text node with a 16px base font. When the center of the actual caret is near the bottom edge, the estimated caret based on the node's line height can fit entirely in the box while the actual caret extends below it. The scroll stays still even though there is room to reveal the caret.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: visibility is tested against the node's line height instead of the caret rectangle
- confidence: sure

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts

<!-- done: 10 findings, files read: 6 -->
