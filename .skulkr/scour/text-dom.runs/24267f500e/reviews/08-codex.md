## Pasting a block with hidden text adds a newline between visible inline words
- where: packages/text-dom/src/pasteRuns.ts:81 (visitElement)
- scenario: Paste `a<div style="visibility:hidden">x</div>b` → the hidden div contributes no text but its opening boundary sets a deferred newline, producing `a\nb`. A hidden block with no visible descendants contributes no rendered text or line boundary, so the result should be `ab`.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteWriter.ts if deferring boundaries until visible descendants write
- size: function
- cause: block boundaries emitted independently of visibility
- confidence: sure

## A nested empty table erases its enclosing cell's tab
- where: packages/text-dom/src/pasteWriter.ts:115 (createPasteWriter.boundary)
- scenario: Paste an outer row with three cells containing A, an empty nested two-cell table, and B → closing the nested row drops the outer middle cell's pending tab, and the outer last cell adds only one. The output is `A\tB`, whereas the empty middle cell should retain its column as in `A\t\tB`.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/pasteCells.ts, packages/text-dom/src/pasteRuns.test.ts
- size: function
- cause: nested cells share the outer cell's deferred tabs and freshness
- confidence: sure

## Relative weight on a semantic bold tag resolves against the tag itself
- where: packages/text-dom/src/runStyle.ts:192 (readWeight)
- scenario: Paste `<strong style="font-weight:bolder">x</strong>` inside a span at weight 200 → CSS resolves bolder against 200 to 400, but the tag reader replaces the inherited weight with its bold default first. The relative declaration then resolves against 700 and the pasted run is bold.
- evidence: read
- severity: low
- fix:
- size: function
- cause: relative CSS weight uses tag-adjusted state
- confidence: sure

## A decoration reset in the longhand leaves the tag's default underline active in pasted text
- where: packages/text-dom/src/runStyle.ts:222 (readDecoration)
- scenario: Paste `<u style="text-decoration-line:initial">x</u>` → CSS resets the line to none, but the fallback reads the literal `initial`, treats it as no declaration, and preserves the tag's underline. The equivalent shorthand reset is already recognized.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial keyword normalized only on the shorthand path
- confidence: sure

## A full-selection toggle can clear a node decoration in the overlay and leave it on after saving
- where: packages/text-dom/src/selectionStyling.ts:67 (canRewriteNode)
- scenario: A host supplies `getRuns`, `setText`, and `setStyle` for a node with node-level underline and an explicitly underlined stored run. Select all, toggle underline off, and commit → the overlay clears the node and run flags, but only the node flag is persisted. The stored run remains underlined and renders underlined again. A full-range rewrite still needs a run writer when it changes stored run flags. The same happens for inherited script with an explicitly scripted run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-text coverage assumed to imply no run changes need saving
- confidence: sure

## Baseline shift on a fixed-size span uses the span's size outside an edit overlay
- where: packages/text-dom/src/runSizeCss.ts:35 (writeRise)
- scenario: Call the documented `runsToDom` with a parent at 16px and a run with `fontSize: 32, baselineShift: 0.25`. Outside the overlay the custom property is absent, so `1em` in vertical-align resolves to the span's 32px and raises the text 8px. The documented parent-size fallback calls for a 4px rise.
- evidence: read
- severity: low
- fix: packages/text-dom/src/domRuns.ts
- size: function
- cause: em fallback evaluated on the sized run
- confidence: sure

## A caret request made while an existing edit has no container is lost
- where: packages/text-dom/src/startEdit.ts:27 (useStartEdit)
- scenario: Open “hello” at offset 2, temporarily pass `container: null`, call `startEdit` for the same ID with `caret: 'end'`, then restore the container. The request writes the initial-caret ref, but the reopening code prefers the carried selection and restores offset 2. The same-ID API promises to move the caret when one is given.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayCarry.ts
- size: design
- cause: explicit caret request stored as a fallback to the carried selection
- confidence: sure

## Clearing bold at the caret changes a regular run's explicit weight for the next character
- where: packages/text-dom/src/selectionStyling.ts:163 (applyStyle)
- scenario: In a node at weight 700, put the caret in a run at weight 300 and use `applyStyleToSelection({ bold: false })`. The next character takes weight 400, creating a visible weight change in an already unbolded run. Applying the identical patch to selected text in that run preserves weight 300 via `unboldOverRange`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: caret unbolding considers node weight alone
- confidence: sure

## Copying text that inherits a node's script loses its super- or subscript on paste
- where: packages/text-dom/src/runSizeCss.ts:29 (writeRise)
- scenario: Copy a run from a superscript node while editing and paste it into an ordinary node. The source span encodes its inherited superscript as an empty `data-script` and a calculated vertical alignment. The paste reader recognizes neither as superscript, though it preserves an explicit run-level superscript. Clipboard markup needs to carry the effective script while ordinary DOM readback still distinguishes inheritance.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts, packages/text-dom/src/pasteRuns.ts
- size: design
- cause: inherited script recorded without its effective value
- confidence: likely

## Inheriting an emphasis property fails to override a semantic tag's default emphasis
- where: packages/text-dom/src/runStyle.ts:290 (styleStateFromElement)
- scenario: Paste `<span style="font-style:normal"><em style="font-style:inherit">x</em></span>` → x becomes italic even though the source declaration inherits the parent's upright style. The weight path likewise retains bold for `<strong style="font-weight:unset">x</strong>` inside regular text, despite weight being inherited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: CSS-wide inherited values leave the tag's default in place
- confidence: sure

## A vertical-align override on a script tag can leave its default script active on paste
- where: packages/text-dom/src/runStyle.ts:251 (readSizeAndScript)
- scenario: Paste `x<sup style="vertical-align:0px">2</sup>` → the source has explicitly replaced the tag's superscript alignment with zero rise, but pasting applies the full Weasel superscript preset. The equivalent `vertical-align:baseline` takes the tag default off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the baseline keyword clears the tag-derived script
- confidence: sure

## Paste propagates ancestor decorations into inline blocks that do not display them
- where: packages/text-dom/src/runStyle.ts:225 (readDecoration)
- scenario: Paste `<u>A<span style="display:inline-block">B</span>C</u>` → A, B, and C all receive underline. CSS text decoration does not propagate into the contents of an atomic inline-level box, so B should stay undecorated.
- evidence: read
- severity: low
- fix: packages/text-dom/src/pasteRuns.ts
- size: function
- cause: ancestor decoration carried across an atomic inline box
- confidence: sure

## Selected text keeps its old shared style after the host changes an inherited value
- where: packages/text-dom/src/publishedRange.ts:54 (usePublishedRange.publishRange)
- scenario: Select two runs, one inheriting an italic node style and one explicitly italic. The range reports uniform italic. Change the host's node style to normal and rerender without moving the selection → `effectiveStyle.italic` becomes mixed because it recomputes from the runs, while `rangeStyle.italic` stays true until the next selection publication.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: inherited-style-dependent aggregate captured only at selection publication
- confidence: sure

## Files read

packages/text-dom/src/pasteRuns.ts
packages/text-dom/src/pasteWriter.ts
packages/text-dom/src/pbt.fixture.ts
packages/text-dom/src/publishedRange.ts
packages/text-dom/src/runSizeCss.ts
packages/text-dom/src/runSplice.ts
packages/text-dom/src/runStyle.ts
packages/text-dom/src/selectionStyling.ts
packages/text-dom/src/sessionState.ts
packages/text-dom/src/startEdit.ts

<!-- done: 13 findings, files read: 10 -->
