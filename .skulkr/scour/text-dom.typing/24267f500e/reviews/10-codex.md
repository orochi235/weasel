## A clipped box loses its scroll offset when its content shrinks at the same alignment
- where: packages/text-dom/src/overlayScroll.ts:78 (rebase)
- scenario: Scroll down in a top-aligned clipped edit, then shorten the contents until the browser clamps the scroll position. The alignment base remains zero, so rebase skips place and the clamp's scroll event is treated as user input. If the contents grow again, the earlier user offset is gone.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: rebase only tracks base changes
- confidence: likely

## Revealing an already visible caret can erase an offset retained through clamping
- where: packages/text-dom/src/overlayScroll.ts:102 (reveal)
- scenario: Scroll an overflowing centered edit, then shorten it until it all fits. Rebase records the browser's clamped position and preserves the offset, but a subsequent reveal with the caret already visible calls read even though neither axis moved. After the content grows again, the user's scroll is lost.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: unconditional offset update in reveal
- confidence: sure

## A rotated run boundary uses the text fragment's screen height as the caret's height
- where: packages/text-dom/src/overlayScroll.ts:202 (lineEdge)
- scenario: In an overflowing clipped box rotated 45 degrees, put the selection at an element boundary beside a long run. When the collapsed range has no box, lineEdge uses the rotated run rectangle's full screen height and screen-left or screen-right edge. The rect includes the run's advance, so reveal can scroll to a point far from the caret.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayScroll.ts
- size: function
- cause: transformed fragment bounding rectangle used as caret geometry
- confidence: likely

## Nested small caps use the enclosing run's scale after a face change
- where: packages/text-dom/src/overlaySmallCaps.ts:241 (normalizeSmallCaps)
- scenario: In a synthetic small-caps run, native input creates an inner span with a different weight or family. The normalizer resolves the inner face and creates its small capitals, but because it is already in a run, it never sets that face's scale. For faces with different synthesis ratios, the inner capitals draw at the outer face's ratio.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: scale is assigned only for newly wrapped text
- confidence: sure

## A pasted element that resets visibility to its initial value stays hidden
- where: packages/text-dom/src/pasteElements.ts:50 (isVisible)
- scenario: Paste HTML containing a span with visibility:hidden around a child with visibility:initial and text inside it, alongside ordinary visible text. The child is visible in the source because the initial value is visible. The paste walker discards the child's text and gets enough other text from HTML that it never falls back to plain text.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteElements.ts
- size: line
- cause: initial treated as inheritance
- confidence: sure

## A preceding table cell with display:block still triggers tab separation
- where: packages/text-dom/src/pasteElements.ts:82 (isFirstCell)
- scenario: Paste a table row whose first td has display:block and whose second td is a normal cell. The parser uses tag names to recognize both for tab separation even when the first td no longer generates a cell box.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteElements.ts, packages/text-dom/src/pasteRuns.ts
- size: function
- cause: cell role inferred solely from tag
- confidence: likely

## Typing one newline can recreate two authored newlines
- where: packages/text-dom/src/overlaySeed.ts:72 (edited)
- scenario: Open text seeded as `a\n\n`, replace it with `a`, then press Shift+Enter at the end in Chromium. The overlay now has the typed break plus the browser's holder, so the raw text is again `a\n\n`. The equality check claims both breaks as authored and the draft saves an extra newline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlaySeed.ts
- size: function
- cause: raw text equality conflates authored breaks and caret holders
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

<!-- done: 7 findings, files read: 8 -->
