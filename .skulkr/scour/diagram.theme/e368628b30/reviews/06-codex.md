## Applying a theme with locked text loses the skipped font-size step
- where: packages/diagram/src/theme/applyTheme.ts:84 (applyDiagramTheme)
- scenario: Apply a 16px theme to a 12px scene with a locked shape, unlock it, then apply the 12px theme. The first apply skips the locked rows but saves the 16px theme. The second subtracts 4 from their original 12px size, leaving them at 8px. Reapplying the 16px theme immediately after unlocking also fails to catch them up because the recorded step is zero.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: document-wide source size advances even when individual writes are skipped
- confidence: sure

## Setting a box fill overwrites explicitly authored header text
- where: packages/diagram/src/theme/applyTheme.ts:145 (colorTextNodesOf)
- scenario: Build a headed node with `colors.headerText` and use a theme whose role supplies no header text color, such as Paper. Set the node's fill with `setDiagramColor`. The edit repaints the header text even though its `ownBand` records the explicit color. A later theme application preserves the accidentally overwritten color.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direct fill edit checks the theme's header text but ignores the author's override
- confidence: sure

## A locked row can leave enlarged text in its old layout
- where: packages/diagram/src/theme/applyTheme.ts:60 (writeAll)
- scenario: Lock one row of a two-row body and set the body's font size to 32px. The other row's font grows in its original text box and can overlap the locked row. The write skips only the locked row, then the relayout skips the entire body because it contains that row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: function
- cause: text writes and layout use different lock scopes
- confidence: sure

## Theme changes replace explicit connector ends that match the old defaults
- where: packages/diagram/src/theme/themeWrites.ts:192 (reEnded)
- scenario: Create an edge in Paper with `colors: { markerEnd: 'arrow' }` and apply a custom theme with `edge.markerEnd: null`. The explicitly authored arrow disappears because it matches Paper's default. An explicitly authored trim identical to the old theme's trim is overwritten for the same reason.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataColors.ts, packages/diagram/src/types.ts, packages/diagram/src/theme/styleField.ts
- size: design
- cause: equality with the previous default substitutes for tracking ownership
- confidence: sure

## Theme changes resize off-page tag text without resizing the tag
- where: packages/diagram/src/theme/themeWrites.ts:268 (themeWrites)
- scenario: In a diagram with a connector split across pages, apply a theme with a larger label font. The tag's text style grows, but its background box and its offset from the stub still use the original pose dimensions. The off-page tag pose derivation uses that box to station the tag, whereas a freshly built tag measures the larger text before positioning it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts, packages/diagram/src/offPage/tag.ts
- size: function
- cause: tag measurement is only performed at creation
- confidence: sure

## Region title size depends on whether a theme was applied or used at construction
- where: packages/diagram/src/theme/themeWrites.ts:281 (themeWrites)
- scenario: Build a titled pool in Paper at 12px and apply a 16px theme. The title grows from 13px to 17px. Building the same pool directly in the 16px theme produces a 13px title because `regionSpecs` uses the theme family and a fixed size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/regionSpecs.ts
- size: function
- cause: generic box text sizing and region title construction use different font rules
- confidence: sure

## Import accepts marker objects with invalid size data
- where: packages/diagram/src/theme/themeFile.ts:24 (isMarker)
- scenario: Import a theme based on Paper with `"markerEnd": {"key":"arrow","size":"large"}`, as can happen when hand editing an exported theme. Import returns a typed theme and sends the invalid size to stroke construction. Marker size accepts a number or a screen-length object, so the renderer cannot resolve the supplied string to a usable length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: marker object validation only checks the key
- confidence: sure

## Files read

packages/diagram/src/theme/applyTheme.ts
packages/diagram/src/theme/fromTokens.ts
packages/diagram/src/theme/resolve.ts
packages/diagram/src/theme/styleField.ts
packages/diagram/src/theme/themeEdit.ts
packages/diagram/src/theme/themeFile.ts
packages/diagram/src/theme/themeFixture.ts
packages/diagram/src/theme/themeWrites.ts
packages/diagram/src/theme/themes.ts
packages/diagram/src/theme/types.ts
<!-- done: 7 findings, files read: 10 -->
