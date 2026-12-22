## A run cannot declare unknown language inside an overlay whose node declares Turkish
- where: packages/text-dom/src/domRuns.ts:128 (runsToDom)
- scenario: Set the base language to `tr` and render a run with `lang: ''`, `textTransform: 'uppercase'` and text `i`. The canvas uses the run's explicit language (the empty tag defaults to ordinary uppercasing), but the DOM span gets no language attribute and inherits Turkish, displaying `İ`. Editing and saving also drops the explicit language from the run.
- evidence: read
- severity: low
- fix: packages/text-dom/src/runStyle.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: empty language conflated with an absent override
- confidence: sure

## A zero-width space typed beside a standalone CR can be mistaken for the CR placeholder
- where: packages/text-dom/src/overlayBreaks.ts:38 (appendOverlayText)
- scenario: Open text containing a lone CR and insert a zero-width space beside the CR within its stand-in, for example using the keyboard on a system with a zero-width-space input method. The reader treats any zero-width space inside a CR stand-in as proof it was written for a CRLF, even though this writer used a newline placeholder for the lone CR. With the insertion before the placeholder, the intended zero-width space then CR reads as CR then LF.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayLines.ts
- size: function
- cause: placeholder kind inferred from editable content
- confidence: sure

## Baseline measurements are reused across documents with different faces
- where: packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)
- scenario: Edit text in the main document, then in an iframe using the same CSS family name and dimensions, with that name bound to a different face in the iframe or falling back there. With both font sets settled, the iframe gets the main document's cache hit despite having different font metrics, shifting the overlay baseline by the difference between the faces. The iframe needs a measurement in its own document.
- evidence: read
- severity: medium
- size: function
- cause: module-wide cache key omits the measuring document
- confidence: sure

## Reopening a carried edit forgets which trailing newline is its caret holder
- where: packages/text-dom/src/editOverlay.ts:63 (openEditOverlay)
- scenario: In a node whose stored text ends with a lone CR, open the edit with the caret just after that CR, type a character, and undo. Restoring the caret at the end of the original text adds a trailing LF for the caret. Move the edit to another container and run a normalization or a run rewrite that preserves the holder. The draft still trims the holder, but the new element lacks the WeakSet marker used by the DOM writers. They treat the CR and holder LF as a CRLF, turn the CR into zero-width text, and lose the extra editable line.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/overlayHolder.ts
- size: function
- cause: holder marker stays on the discarded element
- confidence: likely

## An onEnd callback can cause an onStart notification for a session that is already closed
- where: packages/text-dom/src/editSession.ts:25 (useEditingId)
- scenario: While A is being edited, call startEdit for B. Let the host's onEnd for A synchronously open C, and let its onEnd for C synchronously cancel the edit. The outer startEdit transitions from C to B, publishes B to the live ref, and calls onEnd for C. That callback cancels B, so onEnd for B fires before onStart for B. The outer setter then emits onStart for an edit that has already closed.
- evidence: read
- severity: low
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: start notification proceeds after a reentrant end callback changes the session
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

<!-- done: 5 findings, files read: 11 -->
