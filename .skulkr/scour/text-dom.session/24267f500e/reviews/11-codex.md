## Moving an edit loses its caret-holder marker
- where: packages/text-dom/src/editOverlay.ts:63 (openEditOverlay)
- scenario: Type Enter at the end of a paragraph so the draft tracks a trailing caret-holder LF, then move the open edit to another container. The carried draft and children survive, but endsInHolder stores the marker by element identity. A style rewrite or normalization before the next input sees the new element as unmarked and treats the holder as source. For example, a trailing source CR followed by the holder is rendered as a CRLF, collapsing the empty line intended for the caret.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/overlayHolder.ts
- size: function
- cause: element-local state omitted from carry
- confidence: sure

## Baseline measurements leak across documents
- where: packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)
- scenario: Edit text in a parent document and an already-loaded same-origin iframe. Both overlays request the same CSS family and size, but the iframe defines its own face with different ascent under that family name. The second overlay reuses the first document's baseline and places its text at the wrong vertical position.
- evidence: read
- severity: medium
- size: function
- cause: baseline cache key omits the document
- confidence: sure

## A blur during a failed commit closes the recoverable edit
- where: packages/text-dom/src/editEnd.ts:50 (useEditEnd)
- scenario: The host's onChange focuses a control outside editor chrome and then throws while writing the edit. The synchronous blur reenters commit with the same live id but an empty draft. That nested call closes the session and calls onEnd before the write finishes. The outer catch restores draft state by session number even though the live id has already become null, so the edit cannot be retried.
- evidence: read
- severity: medium
- size: function
- cause: commit in progress is treated as an edit with no draft
- confidence: sure

## Moving the overlay takes focus from an editor chrome field
- where: packages/text-dom/src/editOverlay.ts:94 (openEditOverlay)
- scenario: Keep the edit open by focusing a font-size input recognized by isEditorChrome, then replace the edit's container while the field remains mounted. The migration carries the selection but unconditionally focuses the new overlay and installs its DOM range. The next keystroke edits the text instead of the field the user was typing in.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/useTextEdit.ts
- size: function
- cause: migration uses the focus policy for a fresh edit
- confidence: sure

## A selection ending inside a small-caps stand-in widens to its end
- where: packages/text-dom/src/domOffsets.ts:37 (textPosition)
- scenario: Open synthesized small-caps text containing capital sharp S plus a combining acute accent, with lowercase transform and caret range { start: 0, end: 1 }. The source cluster has two UTF-16 units and displays as a single stand-in holding the transformed text. Offset 1 resolves after the entire stand-in and reads back as 2, so a range selecting just the base letter also selects the accent. The documented range styling contract allows a cut between a letter and its mark.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlaySmallCaps.ts, packages/text-dom/src/overlaySelection.ts
- size: design
- cause: stand-in boundaries cannot represent a source offset inside a cluster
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
