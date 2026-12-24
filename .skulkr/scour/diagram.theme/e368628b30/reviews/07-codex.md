## A fill edit overwrites explicitly authored header text
- where: packages/diagram/src/theme/applyTheme.ts:141 (colorTextNodesOf)
- scenario: Build a header body with an explicit header text color under Paper, then edit its fill. The edit recolors the header text to the fill even though the body owns its header text. Theme application honors that ownership and consequently leaves the overwritten color in place.
- evidence: read
- severity: medium
- size: line
- cause: fill edit ignores ownBand
- confidence: sure

## Recoloring a connector can throw when the scene includes a null-data node
- where: packages/diagram/src/theme/applyTheme.ts:130 (textNodesOf)
- scenario: In a mixed scene, include a generic node with null data and query or set a labeled connector's text color or size. The scan dereferences diagram on null if that node has the connector as its sole dependency. Such unrelated dependents should be skipped.
- evidence: read
- severity: low
- size: line
- cause: unchecked dependent data
- confidence: sure

## A locked label retains a stale font-size baseline
- where: packages/diagram/src/theme/applyTheme.ts:54 (writeAll)
- scenario: Start with a 10px edge label in a theme with base font 12, lock its layer, and apply a theme with base font 18. Unlock the layer and switch back to 12. The label was left at 10px while locked, but the second apply subtracts 6px from it because the document theme advanced. The label should be 10px under its original theme.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: global baseline advances past skipped writes
- confidence: sure

## Off-page tags keep their old bounds when theme fonts change
- where: packages/diagram/src/theme/themeWrites.ts:167 (paintTag)
- scenario: Apply a larger label font to a paged diagram with a split connector. The tag receives the new text style but its padded box and stub offset still use the small font's pose. Creating the same tag under the new theme measures a larger box with offPageTagSize.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: function
- cause: tag data updates without sizing its pose
- confidence: sure

## Theme switching overwrites explicit connector marker choices equal to the old theme
- where: packages/diagram/src/theme/themeWrites.ts:191 (reEnded)
- scenario: Build a connector under Paper with colors.markerEnd explicitly set to 'arrow', then apply a custom theme with markerEnd null. The explicit arrow disappears. An edge that supplies its own marker should retain it even when the value matches Paper. The same ambiguity affects explicit markerStart and trim.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataColors.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: equality used as a proxy for ownership
- confidence: sure

## Theme import accepts a null inline marker drawing that fails during rendering
- where: packages/diagram/src/theme/themeFile.ts:24 (isMarker)
- scenario: Import a theme JSON file with edge.markerEnd set to {"key":"arrow","drawing":null}, such as a file using null for an absent optional drawing as it can for an absent marker. Import accepts it because the key is valid. Rendering passes the null drawing to markerFromDrawing, whose drawnEntry destructures it and throws. The import should reject the malformed drawing.
- evidence: read
- severity: medium
- size: function
- cause: only the marker key is validated
- confidence: sure

## Token themes interpret relative font sizes as pixel counts
- where: packages/diagram/src/theme/fromTokens.ts:28 (diagramThemeFromTokens)
- scenario: A host sets --wzl-font-size to 1rem and uses the documented getComputedStyle custom-property reader. The theme gets a size of 1 because parseFloat strips the unit from the unconverted value. Text should use the resolved pixel size or the Paper fallback when the reader cannot supply it.
- evidence: read
- severity: medium
- size: function
- cause: parseFloat accepts CSS lengths without resolving units
- confidence: sure

## A valid small theme font generates invalid connector label sizes
- where: packages/diagram/src/theme/resolve.ts:46 (themeLabelStyle)
- scenario: Set a custom theme's label font size to 2 in its file. Import accepts it, but a new connector label or off-page tag gets a 0px font because labelStyleOf subtracts two. Applying the same theme to an existing label clamps its size at 1px. Newly created labels should use the same minimum.
- evidence: read
- severity: low
- fix: packages/diagram/src/edgeLabel.ts, packages/diagram/src/theme/themeWrites.ts
- size: function
- cause: label creation skips the minimum used during theme application
- confidence: sure

## Mutating one shipped theme's font also changes other shipped themes
- where: packages/diagram/src/theme/themes.ts:4 (SANS)
- scenario: A typed consumer changes the font size of a custom theme made by spreading Paper and assigning custom.font.size. Night, Pastel, and Mono change too because all four shipped themes share the same mutable font object. The effect extends beyond the theme the consumer derived its custom theme from.
- evidence: read
- severity: low
- size: design
- cause: shared mutable font across presets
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

<!-- done: 9 findings, files read: 10 -->
