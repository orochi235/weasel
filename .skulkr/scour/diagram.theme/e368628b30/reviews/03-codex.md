## Changing a shape's fill overwrites its explicit header text color
- where: packages/diagram/src/theme/applyTheme.ts:142 (colorTextNodesOf)
- scenario: Build a header shape with `colors.headerText` set and use a theme with no role header text. Set the shape's fill with `setDiagramColor`. The header row is recolored to the new fill even though the body carries `ownBand: ['headerText']`. A subsequent theme apply treats the overwritten color as author-owned and preserves it. The explicit header text color should survive the fill edit.
- evidence: read
- severity: medium
- size: line
- cause: fill propagation ignores ownBand
- confidence: sure

## A theme's label face can produce different sizes for fresh and existing labels
- where: packages/diagram/src/theme/resolve.ts:46 (themeLabelStyle)
- scenario: Set a custom theme's label font to size 2. The theme checker accepts it and fresh labels receive size 0 via `labelStyleOf`. Applying the same theme to existing labels with the baseline theme's size instead produces size 1 via `paintText`. Both paths should use the same valid minimum size.
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/theme/themeWrites.ts
- size: function
- cause: label size floor only applied on theme changes
- confidence: sure

## Changing a theme's tag font leaves the off-page tag box at its old size
- where: packages/diagram/src/theme/themeWrites.ts:167 (paintTag)
- scenario: Create a cross-page edge with a long destination page name and apply a theme with a larger label font. The tag text grows while its authored pose retains the smaller width and height. The derived pose positions the tag using that stale box, so the background and gap to the connector no longer fit the text. The tag should be remeasured and repositioned as if built in the new face.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts, packages/diagram/src/offPage/tag.ts
- size: function
- cause: theme writes update tag data without its measured pose
- confidence: sure

## Theme changes treat explicit connector ends as defaults when their values match
- where: packages/diagram/src/theme/themeWrites.ts:191 (reEnded)
- scenario: Build an edge with `colors.markerEnd: 'arrow'` in Paper, which also defaults to an arrow. Apply a theme whose end marker is null. The explicitly specified arrow disappears, though rebuilding the same edge data under the new theme keeps it. Explicit trim values that equal the old default have the same problem.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataColors.ts, packages/diagram/src/types.ts
- size: design
- cause: value comparison substitutes for explicit end ownership
- confidence: sure

## Applying a theme adds a fill to lanes built without one
- where: packages/diagram/src/theme/themeWrites.ts:111 (paintBox)
- scenario: Build a pool with Paper's lane styles, then apply Paper to the scene. `regionSpecs` intentionally emits lane nodes without a fill, but applying Paper creates an opaque lane fill. Applying the same theme changes how the pool draws, while a freshly built Paper pool has no lane fills.
- evidence: read
- severity: medium
- size: function
- cause: box fill writes ignore the lane outline kind
- confidence: sure

## Connector label geometry keeps its old dimensions after a font edit
- where: packages/diagram/src/theme/applyTheme.ts:54 (writeAll)
- scenario: Grow a connector label from size 10 to 24 with `setDiagramFontSize`, or apply a theme with a larger label font. The label's data changes, but its pose retains the width and height measured at 10. The label derivation centers that stale box on the route, so the larger text no longer has the positioning it would get if measured at 24.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeLabel.ts
- size: function
- cause: font writes only trigger body relayout
- confidence: sure

## Locked text permanently misses theme font size changes
- where: packages/diagram/src/theme/applyTheme.ts:84 (applyDiagramTheme)
- scenario: Lock a body, apply a theme with font size 18 to a scene in size 12, unlock the body, then reapply the size-18 theme. Leaving the locked body untouched on the first pass is expected, but the second pass computes a zero step from the saved theme and leaves the unlocked body's text at 12. Further theme changes keep the erroneous six-unit offset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: document theme advances independently of each text's applied baseline
- confidence: sure

## Theme files accept marker sizes that violate the marker type
- where: packages/diagram/src/theme/themeFile.ts:24 (isMarker)
- scenario: Edit an exported theme so its edge end marker is `{"key":"arrow","size":"large"}`, then import it with `parseDiagramTheme`. The parser reports success and returns a theme whose marker size is neither a number nor a screen length. The checker should report the invalid size at import.
- evidence: read
- severity: low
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
<!-- done: 8 findings, files read: 10 -->
