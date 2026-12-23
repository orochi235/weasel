## A caret reveal discards saved scrolling even when the caret is already visible
- where: packages/text-dom/src/overlayScroll.ts:103 (overlayScroll.reveal)
- scenario: Scroll away from a centered or bottom-aligned resting position, then temporarily shrink the content so the scroll box clamps. The next reveal with the caret already visible reads the clamped position back into the saved offset. When the text grows again, the earlier scroll cannot return as rebase promises.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: reveal records a clamped position as user movement
- confidence: sure

## A scroll offset cannot recover when only the available scroll range grows
- where: packages/text-dom/src/overlayScroll.ts:80 (overlayScroll.rebase)
- scenario: In a top-aligned clipped edit, restore a carried vertical scroll before the box has its full scroll extent. Placement clamps the scroll but retains the offset. A later placement with more content can accommodate the offset, yet the canvas alignment remains zero and rebase skips applying it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: rebase only checks the alignment origin
- confidence: sure

## A sheared editor can scroll a fully visible caret out of position
- where: packages/text-dom/src/overlayScroll.ts:164 (caretInBox)
- scenario: In a clipped editor with frame [1, 0.5, 0.5, 1] at zoom 1, a thin 18-pixel vertical caret has a screen bounding box 9 pixels wide and 18 high. The inverse bounding-box calculation reports 30 pixels tall. Near the clipping boundary, reveal scrolls to fit the extra 12 pixels even when the actual caret already fits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inverse projection of a screen bounding box instead of the caret geometry
- confidence: likely

## Replacing all of a node ending in a newline can commit the browser's extra newline
- where: packages/text-dom/src/overlaySeed.ts:73 (seedOverlay.edited)
- scenario: Open an authored string ending in LF, select it all, and use native Shift+Enter so Chromium replaces the selection with a break and a trailing caret holder. The new DOM still ends in a break, so ownBreak stays true even though the original authored break was selected and replaced. The draft keeps the browser's holder as a second newline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayTyping.ts, packages/text-dom/src/overlayEdits.ts
- size: design
- cause: break ownership inferred from the final character alone
- confidence: likely

## A nested face reuses the outer face's synthesized small-cap scale
- where: packages/text-dom/src/overlaySmallCaps.ts:192 (normalizeSmallCaps)
- scenario: When a native edit leaves an inline style element with a different font weight inside a small-caps run, normalization resolves the nested face to choose synthesis. Its pieces still draw using the outer run's custom property. With faces whose x-height to cap-height ratios differ, the canvas draws the nested text at a different size from the edit overlay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested face resolution does not refresh the scale
- confidence: likely

## Inline visibility reset cannot expose text inside a hidden wrapper on paste
- where: packages/text-dom/src/pasteElements.ts:50 (isVisible)
- scenario: Copy an HTML fragment containing a visibility:hidden wrapper and a child with visibility:initial, alongside other visible text. CSS resets the child to visible. The paste reader instead falls back to the wrapper's false visibility and drops the child's text while retaining the rest of the fragment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visibility initial falls through to inheritance
- confidence: sure

## A shadow-hosted editor reads selection from the outer document
- where: packages/text-dom/src/ownDocument.ts:16 (selectionIn)
- scenario: Supply an editor container inside an open shadow root and select a word in the overlay. On a browser that retargets document selection to the shadow host, readSelectionOffsets rejects the boundaries as outside the overlay. Styling and typing then lose the live range or use the saved one.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayListeners.ts
- size: function
- cause: selection lookup ignores the node's root
- confidence: likely

## An IME replacement bypasses the style used for a typed replacement
- where: packages/text-dom/src/overlayTyping.ts:199 (onCompositionStart)
- scenario: Select text across runs with different emphasis and replace it using an IME. A normal typed replacement explicitly takes the first selected character's style. On a noncollapsed selection the composition path never captures that style, so when the native replacement inherits a different run's formatting, composition end only resplits the DOM and leaves that formatting in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: composition routing handles collapsed selections only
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

<!-- done: 8 findings, files read: 8 -->
