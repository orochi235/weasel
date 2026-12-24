## Setting box fill overwrites an authored header text color
- where: packages/diagram/src/theme/applyTheme.ts:141 (colorTextNodesOf)
- scenario: Create a header body with a per-node headerText color and use a role without headerText, such as Paper's default. Change the box fill with setDiagramColor. The header text takes the new fill despite its ownBand ownership, and subsequent theme applies preserve the overwritten value.
- evidence: read
- severity: medium
- size: line
- cause: fill propagation ignores ownBand
- confidence: sure

## Connector color and size helpers throw on unrelated null-data dependents
- where: packages/diagram/src/theme/applyTheme.ts:134 (textNodesOf)
- scenario: Add a scene node with null data and dependsOn containing just a diagram connector's ID, for example a decoration whose position is derived from the connector. Reading the connector's font size scans that dependent and throws when accessing diagram instead of skipping a node that is no label.
- evidence: read
- severity: medium
- size: line
- cause: unguarded access to dependent data
- confidence: sure

## Theme font changes lost while text is locked
- where: packages/diagram/src/theme/applyTheme.ts:83 (applyDiagramTheme)
- scenario: Lock a body in a theme with size 12, apply a size-16 theme, unlock and reapply size 16. The locked body correctly retains 12 during the first apply, but the second apply computes a zero delta against the saved theme and never updates the row. Switching back to size 12 then shrinks it to 8.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: per-row sizing assumes every prior document theme was applied
- confidence: sure

## Switching themes can erase an explicit connector trim
- where: packages/diagram/src/theme/themeWrites.ts:196 (reEnded)
- scenario: Draw a DataEdge with colors.trim set to { end: 0.5 } while the current theme sets the same trim. Apply Paper, whose edge has no trim. The connector expands to the full route because the authored trim compares equal to the source theme's trim.
- evidence: read
- severity: medium
- fix: packages/diagram/src/fromData.ts
- size: design
- cause: equality is used as a substitute for trim ownership
- confidence: sure

## Theme font changes leave connector labels and off-page tags at their old dimensions
- where: packages/diagram/src/theme/applyTheme.ts:54 (writeAll)
- scenario: Apply a 20px custom theme to a 12px diagram with labeled connectors and off-page tags. Both get larger glyphs, but the update only changes their data and sends parents through body relayout. Ordinary labels retain their old hit bounds, and a split connector's tag placement and background still use the old dimensions.
- evidence: read
- severity: medium
- size: function
- cause: text relayout covers only bodies
- confidence: sure

## Growing an unlocked row can leave a partly locked body with overlapping text
- where: packages/diagram/src/theme/applyTheme.ts:54 (writeAll)
- scenario: Lock one row in a multi-row body and set the body's font size to 32px. Unlocked rows receive 32px text, but relayoutBodies skips the body entirely because of the locked sibling, so enlarged text is drawn in the previous row boxes without growing or restacking the body.
- evidence: read
- severity: medium
- size: design
- cause: face writes and relayout use different lock scopes
- confidence: sure

## Applying a connector role can reset an unrelated off-page tag font
- where: packages/diagram/src/theme/themeWrites.ts:268 (themeWrites)
- scenario: Use a custom theme whose label face differs from the document's saved theme, then call setDiagramStyle on a split connector using its saved theme. A tag previously styled in the custom face changes family and fill even though the tag ignores connector roles and the document theme did not change.
- evidence: read
- severity: low
- size: line
- cause: role-scoped writes include tags that do not resolve roles
- confidence: sure

## Relative CSS font sizes become tiny diagram sizes
- where: packages/diagram/src/theme/fromTokens.ts:28 (diagramThemeFromTokens)
- scenario: A host sets --wzl-font-size to 0.875rem (14px with a 16px root) and passes the documented getComputedStyle custom-property reader. The reader supplies 0.875rem, and parseFloat yields 0.875 as the diagram font size instead of converting to pixels or falling back to a readable size.
- evidence: read
- severity: medium
- size: function
- cause: numeric parsing discards CSS units
- confidence: sure

## Theme validation stays stale after in-place corrections
- where: packages/diagram/src/theme/resolve.ts:49 (isWholeTheme)
- scenario: A host constructs a DiagramTheme with a CSS color typed into an editor, calls diagramThemeFrom, then corrects an invalid color by assigning to the existing role style's fill and calls again with the same theme object. The corrected theme keeps falling back because its first validation result is reused for that identity. The reverse sequence also accepts a newly invalid theme.
- evidence: read
- severity: low
- size: design
- cause: validation cached for a mutable public value
- confidence: sure

## Theme file validation accepts malformed marker payloads
- where: packages/diagram/src/theme/themeFile.ts:24 (isMarker)
- scenario: Edit an exported theme JSON so edge.markerEnd is {"key":"arrow","size":"large"}. parseDiagramTheme reports success and returns a value typed as DiagramTheme even though marker size must be a number or an object carrying a pixel length. An object carrying a malformed drawing is accepted by the same check.
- evidence: read
- severity: medium
- size: function
- cause: marker validation checks only the key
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

<!-- done: 10 findings, files read: 10 -->
