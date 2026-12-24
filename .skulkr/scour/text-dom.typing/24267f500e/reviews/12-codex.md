## Caret reveal discards the user's saved offset while scrolling is clamped
- where: packages/text-dom/src/overlayScroll.ts:103 (reveal)
- scenario: Scroll a clipped edit, then shrink its overflow through a style or text change so rebase clamps the physical scroll. A selection reveal with the caret already visible still calls read and overwrites the preserved offset with the clamped position. When overflow returns, the saved scroll no longer comes back.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: unconditional offset capture after reveal
- confidence: sure

## RTL caret fallback chooses the opposite edge of the line
- where: packages/text-dom/src/overlayScroll.ts:202 (lineEdge)
- scenario: In a clipped right-to-left edit, place the caret at an element boundary before its first Hebrew text child where the collapsed element range has no rect. The fallback uses the left edge of the child's line box as its logical start, so reveal can scroll away from the actual caret at the right edge.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: physical edges used as logical edges
- confidence: likely

## An explicitly visible descendant of hidden markup fails to inherit visibility correctly after a reset
- where: packages/text-dom/src/pasteElements.ts:53 (isVisible)
- scenario: Paste HTML containing a visibility:hidden wrapper and a child with visibility:initial and text. CSS resets visibility to visible on that child, but the traversal inherits false and drops its text when the clipboard also contains other visible HTML text.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: initial visibility treated as inherited
- confidence: sure

## Rewriting a trailing CRLF can display it as two line breaks
- where: packages/text-dom/src/overlaySeed.ts:83 (seedOverlay, wrote)
- scenario: Start editing text ending in ordinary text, then paste plain text ending in LF at a caret immediately after an existing CR while replacing the remaining text with the paste. The preexisting holder flag makes runsToDom treat the new final LF as a holder and render the CR as a separate line break. wrote appends the actual holder without repairing that CR stand-in. The source remains CRLF, but the overlay displays an extra line.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlayTyping.ts
- size: design
- cause: holder state carried across a rewrite of authored text
- confidence: sure

## IME replacement of selected text bypasses the selection's insertion style
- where: packages/text-dom/src/overlayTyping.ts:203 (typingHandlers, onCompositionStart)
- scenario: Select across a bold run and a plain run, then replace the selection with Japanese text using an IME. Composition never captures a noncollapsed selection's first-run style and leaves the browser's choice in place. Ordinary insertText and paste both explicitly use the first replaced character, even when that run starts after a preceding plain run.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: composition routing only captures collapsed carets
- confidence: likely

## A noncancelable input can be applied by both the overlay and the browser
- where: packages/text-dom/src/overlayTyping.ts:157 (typingHandlers, onBeforeInput)
- scenario: A browser dispatches noncancelable insertText, such as an input method or system text service can supply, with the caret at a run boundary or an armed style. The handler rewrites the text despite preventDefault having no effect. The browser can then perform its pending insertion against the modified DOM, duplicating the text or applying it at a different point.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rewrite proceeds without checking cancelability
- confidence: likely

## Small-caps normalization can turn a browser line placeholder into authored text
- where: packages/text-dom/src/overlaySmallCaps.ts:172 (normalizeSmallCaps, normalizeText)
- scenario: The browser leaves a line-ending BR in a run immediately before a block boundary, alongside freshly edited lowercase small-caps text. The source walker coalesces the BR with the boundary, but normalizeText copies that BR into the replacement as a literal newline while it rebuilds the lowercase pieces. At a trailing block boundary which otherwise emits nothing, the replacement now contains a literal line break. This can also change which character the holder trim removes.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayLines.ts
- size: function
- cause: BR flattened independently of the shared line rule
- confidence: likely

## Pasted menus join surrounding text on the same line
- where: packages/text-dom/src/pasteElements.ts:11 (BLOCKS)
- scenario: Paste HTML such as `Before<menu><li>One</li></menu>After` from a browser or HTML clipboard producer. The LI can supply the boundaries in that example, but a menu containing buttons directly, as used for toolbars, has no block descendant to supply them. Its visible button labels join the surrounding text despite the menu's default block layout.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: default block tag omitted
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

<!-- done: 8 findings, files read: 8 -->
