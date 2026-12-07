## A line ending in a BR before a block acquires an extra newline
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: A caller serializes a contenteditable containing `first<br><div>second</div>`, for example after a browser-native edit. The BR already ends the first line, but entering the DIV emits another newline, so the serializer yields `first\n\nsecond` and the caret offsets also count the extra break.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: block opening always breaks after any preceding piece
- confidence: sure

## Text after a block is merged into the block's last line
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: A caller serializes a contenteditable containing `<div>first</div>second`. The words display on separate lines, but the serializer produces `firstsecond`. The offset walkers also omit the boundary.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: block closing boundaries are unrepresented
- confidence: sure

## A styled descendant inside a break stand-in loses its style
- where: packages/text-dom/src/domRuns.ts:47 (domToRuns)
- scenario: A caller uses the public serializer on an editable where a break span now holds `\n<b>x</b>` after a native styled insertion. The serializer emits the original break and x with the enclosing run's style, ignoring the B. The resulting run loses bold on x.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayBreaks.ts
- size: function
- cause: styled traversal flattens break stand-in descendants
- confidence: sure

## The old commit closes an edit opened by its change callback
- where: packages/text-dom/src/editEnd.ts:41 (useEditEnd)
- scenario: A host's onChange saves A and immediately starts editing B to advance to the next field. The nested start closes A and opens B synchronously, then the outer commit calls setEditingId(null) and closes B before its overlay can open.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: closing the session after a reentrant callback
- confidence: sure

## A cancelled edit can be carried into a fresh session on the same node
- where: packages/text-dom/src/overlayCarry.ts:49 (stashCarry)
- scenario: The host cancels A, reopens A, and changes the container in the same React batch. Cleanup sees the same node id and a different container, so it stashes the old draft, DOM and undo history. The new session consumes that carry and resurrects the cancelled text.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: design
- cause: carry identity uses node id without session identity
- confidence: sure

## Caret offsets skip formatted text in an iframe's DOM
- where: packages/text-dom/src/domOffsets.ts:30 (overlayPieces)
- scenario: A host calls the exported offset helpers from the parent window on an iframe-created editable containing `<span>hello</span>`. The iframe span fails the parent window's Element test, so offset 3 resolves to the editable's start even though domToRuns finds all five characters.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts, packages/text-dom/src/overlayBreaks.ts
- size: function
- cause: DOM classification depends on the calling window's constructors
- confidence: sure

## A font replacement leaves the overlay using its old CSS baseline
- where: packages/text-dom/src/overlayBaseline.ts:32 (cssBaseline)
- scenario: Open an edit using a registered font, replace that family's face with a font with different ascent or descent, then open the edit again at the same size. The private CSS family name is reused. The cache returns the first face's baseline even after the replacement loads, so placement continues using the wrong vertical correction.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: baseline cache key lacks font revision
- confidence: sure

## The font hold overlooks loading CSS web fonts
- where: packages/text-dom/src/editOverlay.ts:64 (openEditOverlay)
- scenario: A host edits text using a browser-rendered family defined by CSS `@font-face` that is still loading and sets a positive fontHold. The face lookup only tracks private outline loads and returns null for the browser-rendered family, so the overlay immediately shows fallback text and reflows even if the CSS face loads within the requested hold.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayOpen.ts
- size: function
- cause: hold consults only the private face registry
- confidence: sure

## A block inside a break stand-in changes text offsets depending on the reader
- where: packages/text-dom/src/overlayBreaks.ts:16 (restoreBreak)
- scenario: A caller serializes edited markup `abc<span data-break="2028"><div>x</div>\n</span>`. The styled walker calls restoreBreak without the preceding text, so it reads `abcx\u2028`. The offset walker counts a boundary before the DIV, and sourceText also sees the preceding abc and reads a newline there. Caret positions past x are one ahead of the run text used for edits.
- evidence: read
- severity: low
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: break restoration does not consistently receive preceding text
- confidence: sure

## Files read

packages/text-dom/src/armedStyle.ts
packages/text-dom/src/domOffsets.ts
packages/text-dom/src/domRuns.ts
packages/text-dom/src/editEnd.ts
packages/text-dom/src/editOverlay.ts
packages/text-dom/src/editSession.ts
packages/text-dom/src/heldNodeStyle.ts
packages/text-dom/src/index.ts
packages/text-dom/src/overlayBaseline.ts
packages/text-dom/src/overlayBreaks.ts
packages/text-dom/src/overlayCarry.ts

<!-- done: 9 findings, files read: 11 -->
