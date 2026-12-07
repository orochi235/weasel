## Opening a new edit from onChange closes the new edit
- where: packages/text-dom/src/editEnd.ts:41 (useEditEnd)
- scenario: While committing a changed edit on A, the host's onChange calls startEdit('B') to advance to the next label. The nested commit closes A because its draft has already been cleared, and startEdit opens B. The outer commit then calls setEditingId(null), emitting onEnd for B before it can mount. B should remain open.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/editSession.ts, packages/text-dom/src/useTextEdit.ts
- size: function
- cause: unconditional teardown after a reentrant callback
- confidence: sure

## A block following an explicit break adds a second newline
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: Rich content containing `<div>first<br></div><div>second</div>` has two visible lines. The reader emits a newline for the trailing BR and another for the following DIV, saving `first\n\nsecond` and adding a blank line on reopen. The offset and source-text walkers need to agree with the corrected result.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: unconditional block boundary after any prior fragment
- confidence: likely

## Offsets and styled runs disagree on a block inside an edited break stand-in
- where: packages/text-dom/src/domRuns.ts:48 (domToRuns)
- scenario: A browser edit leaves `a<span data-break="2028"><div>b</div></span>c` with the stand-in character replaced. The offset walker emits a block boundary before b because a already precedes it, while domToRuns calls restoreBreak without that prefix and emits `abc`. A selection of b at offsets 2–3 then targets c when applied to the read-back runs.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/domOffsets.ts
- size: function
- cause: break restoration starts with an empty prefix
- confidence: sure

## Overlay runs with their own size lose the authored baseline shift
- where: packages/text-dom/src/domRuns.ts:143 (runsToDom)
- scenario: A run with `fontSize: 32, baselineShift: 0.25` renders raised in the canvas, which computes the shift against the node font size. runsToDom delegates to writeRise, which emits no vertical-align for an absolute size without a script. Opening the editor drops the run back to the ordinary baseline even though its shift survives serialization.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: absolute size disables CSS baseline shift
- confidence: sure

## Changing containers can resurrect a canceled edit of the same node
- where: packages/text-dom/src/overlayCarry.ts:49 (stashCarry)
- scenario: Edit A, type unsaved text, then call cancelEdit(), reopen A, and switch the container in the same React batch. The old effect's cleanup sees the same node id and a different container, so it stashes the canceled DOM and draft after cancelEdit cleared the carry. The new effect consumes them as if the old session were still active. It should seed the new session from A's saved text.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: container carry checks node id without session identity
- confidence: sure

## The baseline cache keeps measurements from a replaced font face
- where: packages/text-dom/src/overlayBaseline.ts:33 (cssBaseline)
- scenario: Open an edit in a registered face and let its CSS baseline be cached. Replace that same registered family, weight and style with a font whose ascent differs, then open the edit again at the same size. The font package replaces the FontFace under the same private CSS family name, but the baseline lookup returns the old measurement before considering font state. The editor remains vertically offset after the replacement has loaded.
- evidence: read
- severity: low
- fix: packages/font/src/domFace.ts
- size: design
- cause: baseline key omits font face generation
- confidence: sure

## Edit overlays mount in an iframe but use the parent window's selection
- where: packages/text-dom/src/editOverlay.ts:89 (openEditOverlay)
- scenario: A host gives useTextEdit a container in a same-origin iframe. Mounting adopts the overlay into the iframe and focus lands there, but startEdit with caret 'all' adds its range to the parent window's selection, which cannot select the iframe's nodes. The requested selection should be installed in the iframe and subsequent editing should read that same selection.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlaySelection.ts, packages/text-dom/src/overlayOpen.ts, packages/text-dom/src/overlayTyping.ts, packages/text-dom/src/overlayListeners.ts, packages/text-dom/src/domOffsets.ts, packages/text-dom/src/runStyle.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: selection and DOM operations use ambient window and realm
- confidence: sure

## Text after the last block is joined to the block's line
- where: packages/text-dom/src/domRuns.ts:55 (domToRuns)
- scenario: Pass an editable DIV containing `<div>first</div>second` to the exported domToRuns reader. The browser places second below first, but the walker only emits a newline on entering a block after earlier text, so it returns `firstsecond`. The serialization and offset walkers should preserve the boundary before second.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: block exits do not contribute a boundary
- confidence: sure

## A zero-width space typed before a line separator can swap places with it
- where: packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)
- scenario: A U+2028 stand-in begins the overlay and contains its generated LF. An input method inserts U+200B at the start of that text node, leaving U+200B followed by LF. The reader replaces the first match with U+2028, so the next normalization sees U+2028 followed by LF and introduces an extra line. It should keep the typed U+200B and restore the LF stand-in to U+2028.
- evidence: read
- severity: low
- fix:
- size: line
- cause: restoration accepts either placeholder for any break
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
