## Text following a block loses the block's closing line boundary
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: Call the public serializer on an editable fragment such as `<div>First</div>Second` → the two displayed lines read back as `FirstSecond`. The walker emits a newline only on entry to a block that follows existing text, so it misses the boundary from a block to following inline content.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts
- size: design
- cause: block boundaries tracked only on entry
- confidence: sure

## A commit can close a different edit opened by its write callback
- where: packages/text-dom/src/editEnd.ts:41 (useEditEnd)
- scenario: A host's `onChange` opens the next text node with `startEdit` after saving the current one → the nested commit sees the old ID with no draft, closes it, and opens the next ID. The original commit then clears that new ID and calls its `onEnd` before it can mount. The edit requested by the host should stay open.
- evidence: read
- severity: medium
- size: function
- cause: unconditional session reset after calling host code
- confidence: sure

## A native empty editing block in the middle of the text adds an extra blank line
- where: packages/text-dom/src/domRuns.ts:43 (domToRuns)
- scenario: A contenteditable tree with `<div>A</div><div><br></div><div>B</div>` displays one blank line between A and B. The two block entries and the middle block's placeholder BR each emit a newline, so the readback is `A\n\n\nB` instead of `A\n\nB`. Trimming a trailing caret holder cannot remove an interior placeholder.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts
- size: design
- cause: placeholder BR counted as a content break
- confidence: sure

## A block inside a break stand-in makes selection offsets disagree with the serialized text
- where: packages/text-dom/src/domRuns.ts:48 (domToRuns)
- scenario: Given `a<span data-break="2028"><div>b</div></span>c` after an edit replaces the stand-in contents, the DOM offset walker counts the div boundary after a, yielding offset 2 before b. The serializer restores the stand-in without passing the preceding text, suppresses the boundary, and returns `abc`, where offset 2 is after b. A subsequent styling or replacement operation can address the wrong character.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/domOffsets.ts
- size: function
- cause: break decoder resets the preceding-text context
- confidence: sure

## A nested wrapper changes an authored hard break to a line feed
- where: packages/text-dom/src/overlayBreaks.ts:21 (restoreBreak)
- scenario: If an edit wraps the placeholder text node of `<span data-break="2028">\n</span>` in an inline span, the decoder only searches its immediate text children and returns LF from the descendant instead of restoring U+2028. The same shape around the zero-width CRLF placeholder leaves a literal zero-width space in the saved text.
- evidence: read
- severity: low
- size: function
- cause: placeholder search stops at immediate children
- confidence: sure

## Offsets skip run spans in a same-origin iframe
- where: packages/text-dom/src/domOffsets.ts:30 (overlayPieces)
- scenario: A host imports the package in the parent window and calls the public offset helpers on an iframe-owned element containing an iframe-created span with `hello`. The span fails the parent window's Element check, leaving the piece list empty. Offset 3 resolves to the root's start even though the text reader walks the span.
- evidence: read
- severity: low
- size: line
- cause: realm-specific Element check
- confidence: sure

## Moving the container while reopening the same node revives the previous edit
- where: packages/text-dom/src/overlayCarry.ts:49 (useEditCarry)
- scenario: In one batched handler, cancel a modified edit of A, reopen A, and switch its container. The old effect's cleanup sees the same node ID and a new container, so it stashes the canceled DOM, draft, and history. The new session takes that carry and shows the canceled changes instead of seeding from A. The same collision can occur after committing and reopening.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: design
- cause: carry keyed by node ID instead of edit session
- confidence: sure

## A fallback baseline can stay cached after an outline font arrives
- where: packages/text-dom/src/overlayBaseline.ts:33 (cssBaseline)
- scenario: Open a node whose outline font is registered with an asynchronous byte supplier. The private family name is already in the CSS stack, but the FontFace has yet to be added to document.fonts, so the set can report loaded while the baseline probe measures the fallback. When the font arrives, the CSS key is unchanged and placement keeps subtracting the fallback baseline even as glyphs render in the loaded face.
- evidence: read
- severity: medium
- size: function
- cause: baseline cache does not track font availability
- confidence: sure

## The font-load promise retains removed overlays after their hold expires
- where: packages/text-dom/src/editOverlay.ts:83 (openEditOverlay)
- scenario: A font load that stays pending outlasts the short hold while a user repeatedly opens and closes edits. Each promise reaction captures release, which in turn captures the overlay, its boxes and frame via place. The timer and DOM nodes are removed on close, but those captures remain reachable through the shared font load until it settles.
- evidence: read
- severity: low
- size: function
- cause: promise reaction retains session objects after release
- confidence: sure

## A run's weight or slant can resolve to a face the overlay never uses
- where: packages/text-dom/src/domRuns.ts:118 (runsToDom)
- scenario: Under the substitute policy, a family registered with only a bold outline can use the default family's regular outline for the node and its own outline for a bold run. The serializer resolves the bold run's face but only assigns a CSS family when the run explicitly carries fontFamily. A bold run that inherits the authored family keeps the node's substitute CSS family and draws the wrong face.
- evidence: read
- severity: low
- size: function
- cause: CSS family emission gated on authored family override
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

<!-- done: 10 findings, files read: 11 -->
