## A pasted CRLF can display as two breaks when the clipboard preserves it in markup
- where: packages/text-dom/src/overlayTyping.ts:123 (onPaste)
- scenario: Paste the editor's own copied CRLF stand-in followed by its LF at the end of an edit whose original text has no final break. The HTML reader restores the CR and LF, but runsToDom sees the incoming final LF as a holder because the overlay is already marked. It renders the CR as a separate break before the real LF, then onWritten appends the actual holder. The authored CRLF should display as one break.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySeed.ts, packages/text-dom/src/overlayEdits.ts, packages/text-dom/src/domRuns.ts
- size: design
- cause: rewrite interprets incoming text using outgoing holder state
- confidence: sure

## The clipped overlay can lose the user's scroll when it temporarily shrinks
- where: packages/text-dom/src/overlayScroll.ts:78 (rebase)
- scenario: Scroll an overflowing top-aligned edit vertically, then resize its box until the browser clamps scrollTop. Its alignment base remains zero, so rebase skips place and the scroll listener records the clamp as a user offset. Shrink the box again and the earlier offset is lost. The controller's explicit clamping rule says to retain that offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebase ignores frame and scroll extent changes
- confidence: sure

## Revealing an already visible caret can discard a carried scroll offset
- where: packages/text-dom/src/overlayScroll.ts:103 (reveal)
- scenario: An armed clipped edit carries a user offset to its new container. The new box clamps the offset and the caret is already visible. A selection change calls reveal, which makes no movement but still overwrites the carried offset with the clamped value. When the box has room again, the user's scroll is lost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-op reveal records clamped scroll as user intent
- confidence: sure

## Caret revelation overestimates line height in rotated boxes
- where: packages/text-dom/src/overlayScroll.ts:165 (caretInBox)
- scenario: Rotate a clipped text box by 45 degrees and put a caret one-quarter of a line from its top, so part of the caret is clipped. The inverse projection of the screen bounding rectangle doubles the height of the nearly zero-width caret. For a box about one line high the estimated caret can cover both edges, which makes verticalReveal return zero even when the actual caret would fit and needs scrolling.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projects the screen bounding box instead of the caret
- confidence: sure

## A missing collapsed range rectangle gives the wrong edge for RTL text
- where: packages/text-dom/src/overlayScroll.ts:202 (lineEdge)
- scenario: In an overflowing RTL edit, select the DOM boundary before a Hebrew run where the collapsed range has no rectangle. The fallback uses the run's left edge and may scroll there even though its logical start is at its right edge. At the end of the run it makes the opposite error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical edges used for logical boundaries
- confidence: likely

## Browser-native Enter can style a replacement differently from typing and paste
- where: packages/text-dom/src/overlayTyping.ts:169 (onLineBreak)
- scenario: Select across bold and plain runs and press Enter or Shift+Enter. With no armed style and no special hard-break span, the browser performs the insertion and domToRuns assigns a block-edge break its enclosing style. A regular typed character or pasted newline over the same selection takes the first selected character's style through styledForRange. A browser-created block edge at overlay level thus loses the bold style.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: line-break replacement bypasses run-style routing
- confidence: likely

## Committing an IME replacement bypasses the first-selected-character style rule
- where: packages/text-dom/src/overlayTyping.ts:203 (onCompositionStart)
- scenario: Select text beginning inside a bold run and extending into a differently styled run, then replace it using an IME. A noncollapsed selection never enters the composition routing branch, so the browser's replacement style is accepted regardless of where the selection started. Ordinary typing and paste explicitly choose the first selected character's style for this operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: composition routing handles only collapsed selections
- confidence: likely

## Small-caps normalization can turn a redundant browser BR into authored text
- where: packages/text-dom/src/overlaySmallCaps.ts:175 (normalizeText)
- scenario: A small-caps run ends in browser-edited plain lowercase text and a BR, immediately before a DIV line boundary. The source walker absorbs that BR into the block boundary, but normalizeText joins it into the run as LF. Since the lowercase text needs a small-caps piece, it rewrites the whole stretch, materializing the LF even when the following block is empty and the original boundary emitted no character. The source should survive a presentation rewrite unchanged.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayLines.ts
- size: function
- cause: flattened BRs bypass the line rule in replacement text
- confidence: sure

## CSS visibility reset still hides pasted text
- where: packages/text-dom/src/pasteElements.ts:50 (isVisible)
- scenario: Paste HTML containing a span with visibility:initial inside a visibility:hidden parent. CSS initial visibility is visible, so the span is drawn in the source document, but the reader inherits false and drops its text from a fragment that also contains visible text elsewhere.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial visibility treated as inheritance
- confidence: sure

## Default block layout is lost for common pasted containers
- where: packages/text-dom/src/pasteElements.ts:11 (BLOCKS)
- scenario: Paste HTML containing consecutive section headings followed by text in a header and then an aside or hgroup, without explicit display style. For an hgroup or an older HTML center container, the omitted tag is treated as inline and adjacent text joins across its block edge. The rendered source puts that container on its own line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete default block tag list
- confidence: sure

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts
packages/text-dom/src/ownDocument.ts
packages/text-dom/src/pasteElements.ts

<!-- done: 10 findings, files read: 8 -->
