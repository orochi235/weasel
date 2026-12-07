## Replacing two final newlines with one can be discarded as an unchanged edit
- where: packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)
- scenario: Open plain text `a\n\n`, select all, and paste plain text `a\n`. After the rewrite `wrote` appends a caret holder, so the DOM text is `a\n\n` again. `edited` matches that string to the original text and treats both newlines as source. The draft and commit can both miss the deletion.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: raw text equality overrides known caret-holder ownership
- confidence: sure

## Native dialogs can lose focus when a style control updates the overlay
- where: packages/text-dom/src/overlaySelection.ts:83 (restoreOverlayFocus)
- scenario: Apply a live style from a focused button inside an open nonmodal native `<dialog>` with no explicit role attribute. The button is not a text entry and the attribute selector misses the native dialog, so focus and selection move back to the overlay during the dialog interaction.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: dialog guard only matches explicit ARIA roles
- confidence: sure

## Caret reveal uses the middle of a run for element-boundary selections
- where: packages/text-dom/src/overlayScroll.ts:138 (caretRect)
- scenario: Select all in a clipped overlay holding one long run, with the range ending at the overlay's child boundary after that span. A collapsed range at that boundary has no rect. The fallback takes the full span's bounding box and reveals its center even if the selection's actual end remains far outside the view.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: element rect used without resolving the caret edge
- confidence: sure

## Synthetic small caps shrink the first capital of a titlecase expansion
- where: packages/text-dom/src/overlaySmallCaps.ts:33 (smallCapsPieces)
- scenario: Use synthetic small caps with `capitalize` on a word beginning with `ß` or an `ﬁ` ligature. The canvas titlecases the first source character to `Ss` or `Fi`, then draws the first resulting capital at full size and the second at small size. Both outputs map to one source offset. The overlay marks that entire character small and shows two small capitals.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: mixed-size expansion collapsed to one flag per source character
- confidence: sure

## Synthetic small caps split decomposed accents from their base letters
- where: packages/text-dom/src/overlaySmallCaps.ts:39 (smallCapsPieces)
- scenario: Edit `cafe\u0301` with a shaped font that lacks native small caps. The lower-case `e` goes into the reduced-size span, but the combining acute accent has no uppercase mapping and goes outside that span at the normal size. The font cannot position the accent with the same cluster and size as the canvas, which shapes the transformed `E` plus accent together.
- evidence: read
- severity: low
- fix:
- size: function
- cause: font-size boundaries computed per code point instead of per grapheme
- confidence: sure

## Solid text paint loses its opacity during editing
- where: packages/text-dom/src/overlayStyle.ts:21 (applyOverlayStyle)
- scenario: Edit a text node with black solid paint at opacity 0.25. The canvas folds the paint opacity into the text alpha. The overlay takes just the paint's color string and displays fully opaque black.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: reading solid color without paint opacity
- confidence: sure

## Rewriting selected runs can steal focus before the dialog guard runs
- where: packages/text-dom/src/overlaySelection.ts:65 (writeRunsPreservingSelection)
- scenario: While a range is selected, drag a focused slider inside the editor's open `[role="dialog"]` and apply its live style. The rewrite restores the DOM selection into the contenteditable in Chromium, which can focus it. The later dialog guard in `restoreOverlayFocus` cannot preserve the slider's focus after that transfer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: selection restoration checks text entries only
- confidence: sure

## A line break can retain the separator it replaced inside a break stand-in
- where: packages/text-dom/src/overlayTyping.ts:133 (onBeforeInput)
- scenario: Select the displayed line feed inside a `data-break` span for a source U+2028 and press Shift+Enter. The stand-in guard applies only to a collapsed caret, leaving the browser to replace the selected line feed with a break in the existing span. When the browser inserts a text line feed there, the next DOM read decodes it as U+2028 again instead of writing the requested LF.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: break stand-in guard excludes noncollapsed replacement
- confidence: likely

## A caret holder can turn a lone carriage return into half of a CRLF
- where: packages/text-dom/src/overlaySeed.ts:70 (seedOverlay)
- scenario: Open text ending in a lone CR with the caret at the source end, type a character through an armed style, then undo. The rewrite restores the CR and adds a synthetic LF for the caret. Move earlier in the text and type. The normalizer now sees CR followed by LF and converts the CR stand-in to zero width, dropping the extra visible line the caret holder was intended to provide for the lone CR.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: synthetic LF participates in source CRLF detection
- confidence: sure

## Caret reveal can alternate scroll positions for an oversized line
- where: packages/text-dom/src/overlayScroll.ts:83 (reveal)
- scenario: In a clipped box 25 pixels tall with a 60-pixel line and more text below it, move the caret to a middle line. Revealing an overflowing top aligns that edge, so the next reveal sees only the bottom overflow and aligns the other edge. Each later reveal at the same caret can jump between those positions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: competing edge corrections when the line cannot fit
- confidence: sure

## Files read

packages/text-dom/src/overlayScroll.ts
packages/text-dom/src/overlaySeed.ts
packages/text-dom/src/overlaySelection.ts
packages/text-dom/src/overlaySmallCaps.ts
packages/text-dom/src/overlayStyle.ts
packages/text-dom/src/overlayTyping.ts

<!-- done: 10 findings, files read: 6 -->
