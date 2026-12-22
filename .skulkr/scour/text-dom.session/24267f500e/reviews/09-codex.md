## A run's empty language override inherits the node's language in the editor
- where: packages/text-dom/src/domRuns.ts:128 (runsToDom)
- scenario: With a Turkish node using uppercase and a run { text: 'i', lang: '' }, resolveRuns uses locale-neutral casing and draws I. The overlay omits the run's lang attribute and the browser inherits Turkish, drawing İ. After a text edit commits, the run also loses the override because the DOM reader drops empty lang values.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: empty language treated as absence
- confidence: sure

## Runs inheriting a script keep the node face's script metrics after a face change
- where: packages/text-dom/src/domRuns.ts:137 (runsToDom)
- scenario: Edit a superscript node with a run using a different font family whose superscript preset has a different scale or shift. Canvas resolves the inherited script using the run's face. The overlay inherits the root's size and rise because writeRise checks only run.script, so the run changes size or baseline on entering the editor.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runSizeCss.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: inherited script omitted from run metrics
- confidence: sure

## Reentrant blur can report the end of an edit before its write finishes
- where: packages/text-dom/src/editEnd.ts:48 (useEditEnd)
- scenario: An onChange callback moves focus to a regular button before storing the edit. That synchronously blurs the overlay and invokes commit again for the same session. The inner call finds the cleared draft, closes the edit, and calls onEnd while the old text is still stored. UseTextEditOptions promises onEnd after the commit has been written. If the write then throws, the outer catch puts the draft back into an already closed session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive commit closes the session during the write
- confidence: sure

## A document can reuse an edit baseline measured for a different font face
- where: packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)
- scenario: Open the editor in the main document and then in an iframe with a settled font set. Both use the same CSS family name, size, and line height, but each defines that family with different font metrics. The second edit reuses the first document's baseline and places its text and caret at the wrong height. Registering listeners for the iframe's already settled fonts does not invalidate that entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline cache shared across documents
- confidence: sure

## A migrated edit takes focus from an active editor control
- where: packages/text-dom/src/editOverlay.ts:94 (openEditOverlay)
- scenario: Focus a font-size input recognized by isEditorChrome while editing, then replace the container while the same session stays open. The carry preserves the text selection for later styling, but the remount focuses the new contenteditable unconditionally. The next digit goes into the scene text instead of continuing the size entry.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/useTextEdit.ts
- size: design
- cause: initial focus behavior applied to a carried session
- confidence: sure

## Two spellings of an unfilled run show different colors while editing
- where: packages/text-dom/src/domRuns.ts:125 (runsToDom)
- scenario: Edit a red node with an unfilled run represented as fill: {}, which the Fill type documents as painting nothing. The overlay shows it in the node's red. The equally unfilled fill: null run shows in black, the overlay's legibility fallback for unfilled text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unfilled fallback checks only null
- confidence: sure

## An offset inside a multi-unit small-caps stand-in comes back as the end
- where: packages/text-dom/src/domOffsets.ts:35 (textPosition)
- scenario: Serialize a synthetic small-caps run under lowercase containing capital sharp S followed by a combining acute accent. Its one stand-in holds both source code units. Mapping source offset 1 and reading the resulting DOM position returns 2 because any positive offset selects after the stand-in. The public offset mapping promises a round trip and gives no rule for snapping positions inside stand-ins.
- evidence: read
- severity: low
- fix:
- size: design
- cause: atomic stand-ins collapse interior source offsets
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

<!-- done: 7 findings, files read: 11 -->
