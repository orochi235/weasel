## Moving a duplicate cut leaves a boundary at its old gap
- where: packages/ui-logic/src/cuts.ts:110 (withCutMoved)
- scenario: With rows a, b, c, d and persisted cuts ['b', 'b'], the list shows one cut above b. Moving it above c produces ['c', 'b'], creating an extra visible group while leaving the old boundary in place. Duplicate names are documented as counting once, so moving that boundary should leave only a cut above c.
- evidence: read
- severity: low
- size: function
- cause: move rewrites only the first occurrence of a deduplicated boundary
- confidence: sure

## List headings and empty messages cannot wrap ordinary CJK text
- where: packages/ui-logic/src/rowListParts.ts:97 (wrapWords)
- scenario: A narrow vertical list has a translated heading such as 「最近使用したドキュメント」 with no ASCII spaces. The DOM's normal wrapping can break between characters, but shared measurement returns one line wider than the available column. The layout reserves only one line and places the next row too high. Empty messages use the same wrapper.
- evidence: read
- severity: medium
- size: function
- cause: line breaks are recognized only at ASCII spaces
- confidence: sure

## A list with a text heading reports the first row's baseline
- where: packages/ui-logic/src/rowList.ts:271 (measureRowList)
- scenario: A vertical list with a "Recent" heading before its first row reports the row's baseline below the heading. A parent aligning the list via Measured.baseline should align to the heading's first line.
- evidence: read
- severity: low
- size: function
- cause: baseline calculation skips headings
- confidence: sure

## Horizontal cuts measure upright Japanese labels as horizontal text
- where: packages/ui-logic/src/rowListParts.ts:118 (barPieces)
- scenario: A horizontal list supplies a cut label such as 「区切り」. The DOM's vertical-rl label uses vertical glyph advances along the bar, whereas the shared measurement uses horizontal advance width. Japanese fonts can use different advances for these glyphs, shifting the measured label and the lines it divides.
- evidence: read
- severity: low
- size: design
- cause: text measurement has no vertical writing mode
- confidence: likely

## An empty list with a suppressed message reserves a phantom text line
- where: packages/ui-logic/src/rowList.ts:218 (measureEmpty)
- scenario: A caller passes rows: [] and empty: '' to leave a blank padded state. wrapWords returns [''], so the measured state adds a full text line and reports a text baseline. The DOM's empty element contributes only its block padding, and a measured box with no text should report its bottom edge as the baseline.
- evidence: read
- severity: low
- size: function
- cause: empty text is treated as one measured line
- confidence: sure

## A whitespace-only cut label produces different bar geometry across targets
- where: packages/ui-logic/src/rowListParts.ts:117 (barPieces)
- scenario: A cut label callback returns a space for a blank caption. DOM CutBar tests the raw string and renders a label slot plus a second line. Shared measurement trims it and produces a single uninterrupted line. Even with zero text advance, the DOM's label slot and second line add gaps.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/CutBar.tsx
- size: function
- cause: part presence is tested before whitespace collapse in the DOM and after it in measurement
- confidence: sure

## Menu shortcut measurement omits tabular digit shaping
- where: packages/ui-logic/src/menuPanel.ts:123 (measureMenuPanel)
- scenario: A theme overrides the numeric font with a proportional face supporting tabular figures, and a menu uses a shortcut such as Ctrl+1. The DOM uses that face's tabular advances through numeric.module.css. Measurement passes the family but has no way to request tabular figures, so it can reserve a different shortcut width and truncate at a different panel width.
- evidence: read
- severity: low
- fix: packages/ui-logic/src/measure.ts, packages/ui/src/createDomMeasureEnv.ts
- size: design
- cause: FontSpec carries the numeric family but no numeric feature setting
- confidence: sure

## Files read

packages/ui-logic/src/button.ts
packages/ui-logic/src/controlSize.ts
packages/ui-logic/src/cuts.ts
packages/ui-logic/src/focus.ts
packages/ui-logic/src/hold.ts
packages/ui-logic/src/index.ts
packages/ui-logic/src/measure.ts
packages/ui-logic/src/menuPanel.ts
packages/ui-logic/src/pbt.fixture.ts
packages/ui-logic/src/rowList.ts
packages/ui-logic/src/rowListParts.ts

<!-- done: 7 findings, files read: 11 -->
