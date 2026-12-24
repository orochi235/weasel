## Clipped text forgets a carried scroll offset when the box clamps
- where: packages/text-dom/src/overlayScroll.ts:77 (overlayScroll.rebase)
- scenario: Scroll a top-aligned clipped text box down, then enlarge the box until its contents fit. The browser clamps its scroll position while the alignment base stays at zero. The scroll listener records the clamp as user scroll, and shrinking the box again at the same base never reapplies the original offset.
- evidence: read
- severity: medium
- size: function
- cause: alignment coordinates are the only rebase trigger
- confidence: likely

## Revealing a stationary caret overwrites the retained scroll offset
- where: packages/text-dom/src/overlayScroll.ts:92 (overlayScroll.reveal)
- scenario: Scroll a clipped, bottom-aligned box away from its alignment, then resize it so the rebased offset is clamped with the caret still visible. A reveal with zero movement unconditionally reads the clamped offset back, so subsequent growth cannot recover the user's previous offset as rebase promises.
- evidence: read
- severity: low
- size: line
- cause: reveal records scroll even when it did not move the box
- confidence: sure

## An authored CRLF is drawn as two breaks when typed through an armed style
- where: packages/text-dom/src/overlayTyping.ts:185 (typeThrough)
- scenario: Open text containing `a\rb`, delete the final `b`, then arm bold and insert a line feed directly after the CR. The DOM rewrite uses the existing holder marker and treats the newly inserted LF as a holder, so it writes the CR as a full line break. The written callback then adds the real holder. The logical text is CRLF, but editing shows an extra line because the CR never became the zero-width half of the pair.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayEdits.ts, packages/text-dom/src/overlaySeed.ts
- size: function
- cause: DOM rewrite interprets an authored newline using the previous DOM's holder state
- confidence: sure

## An IME replacement bypasses the first-replaced-character styling rule
- where: packages/text-dom/src/overlayTyping.ts:197 (onCompositionStart)
- scenario: Select across a boundary with unstyled text immediately before the selection and a bold character starting the selection. Replacing with ordinary typing explicitly takes bold from the first selected character. Replacing with an IME leaves the browser to choose its insertion style, so when the selection starts at the end of the unstyled text node it can insert in that node and commit unstyled.
- evidence: read
- severity: medium
- size: function
- cause: composition routing only considers collapsed selections
- confidence: likely

## An empty data transfer lets the browser insert its clipboard markup
- where: packages/text-dom/src/overlayTyping.ts:112 (onPaste)
- scenario: A browser delivers a rich paste through a trusted paste event with clipboard data but omits dataTransfer on its subsequent beforeinput. The overlay listens only to the latter and leaves its default action enabled, bypassing the clipboard-to-runs rules that discard source layout and retain emphasis.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayListeners.ts
- size: design
- cause: paste interception depends entirely on beforeinput dataTransfer
- confidence: likely

## Bracketed inline ruby becomes a line break when pasted from a block tag
- where: packages/text-dom/src/pasteElements.ts:63 (isBlock)
- scenario: Paste inline HTML such as `a<div style="display:ruby">漢</div>b`. Ruby is an inline-level display, but the detector falls back to the DIV tag and puts the annotation text on its own line.
- evidence: read
- severity: low
- size: line
- cause: missing explicit inline-level display keyword
- confidence: sure

## Copying a displayed element with a hidden attribute drops its text
- where: packages/text-dom/src/pasteElements.ts:45 (isUndisplayed)
- scenario: Paste HTML containing `<span hidden style="display:inline">visible</span>` alongside other visible text. The explicit display makes that span visible at the source, but the HTML reader skips it solely because of the attribute. Because other HTML text remains, the plain-text fallback cannot recover the missing word.
- evidence: read
- severity: low
- size: function
- cause: hidden attribute treated as overriding CSS display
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
