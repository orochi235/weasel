## Theme changes lose their end-marker and trim updates on locked connectors
- where: packages/diagram/src/theme/themeWrites.ts:230 (connectorStroke)
- scenario: Build an arrow in Paper, lock it, and apply a custom theme with markerEnd null or a different trim. The locked connector correctly keeps its old stroke. Unlock it and apply the custom theme again. The saved document already names that theme, so the old arrow or trim is now mistaken for a hand override and never catches up.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: previous connector defaults inferred from a document theme that advanced while the connector was locked
- confidence: sure

## Retheming changes cluster heading faces without recomputing their geometry
- where: packages/diagram/src/theme/applyTheme.ts:62 (writeAll)
- scenario: Build a cluster with multiple heading rows in Paper, then apply a theme with a much larger font. The headings acquire the larger face, but their boxes, anchor offsets and cluster top inset still describe the old measurements. Rows can overlap or run into the cluster contents. A fresh build reserves room for the larger headings.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataClusters.ts, packages/diagram/src/clusterBox.ts
- size: design
- cause: face-change layout dispatch covers body rows and connector text only
- confidence: sure

## A locked connector's dependent labels still change under a theme
- where: packages/diagram/src/theme/themeWrites.ts:286 (themeWrites)
- scenario: Build a labeled connector using diagramScene, lock only the connector, then apply a theme with a larger label font. The label is a scene sibling with dependsOn pointing at the connector. Scene locks walk parents, so writeAll resizes and recolors the label while preserving the wire. The connector's look should stay together while locked.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: function
- cause: theme writes check the dependent label's lock without checking its connector
- confidence: sure

## Retheming leaves text in bodies with slots at its old layout bounds
- where: packages/diagram/src/theme/applyTheme.ts:82 (writeAll)
- scenario: Build a diagram node with a label row and a slot row, then apply a substantially larger theme font. bodyLayoutOf records that body as fixed. writeAll enlarges the label's face, but relayoutBodies only handles the body record, so the label keeps its old box and the rows keep their old spacing. The same node built directly in the larger theme reserves room for the label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: design
- cause: face changes reach fixed bodies without a corresponding layout update
- confidence: sure

## Font size changes lose the tracking specified on a text row
- where: packages/diagram/src/theme/themeWrites.ts:177 (paintText)
- scenario: Build a row with tracking 0.1 at 12px, then apply a 24px theme or set its font size to 24px by hand. Both edits keep letterSpacing at 1.2 world units. Building that row at 24px produces 2.4 world units. The edited row should retain the tracking ratio supplied in its row style.
- evidence: read
- severity: low
- fix: packages/diagram/src/theme/applyTheme.ts
- size: function
- cause: resizing changes fontSize independently of letterSpacing
- confidence: sure

## Theme import accepts marker paint opacity that cannot be rendered
- where: packages/diagram/src/theme/markerCheck.ts:24 (isMarkerPaint)
- scenario: Import a theme JSON file containing an inline connector marker with drawing fill {"color":"#ff0000","opacity":"50%"}. The paint validator checks the color and accepts the marker. The renderer multiplies alpha by the supplied string, producing NaN. The importer should report the invalid paint when it reads the file.
- evidence: read
- severity: low
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: marker paint validation omits optional paint fields consumed by rendering
- confidence: sure

## Choosing a color role replaces an explicitly chosen row font family
- where: packages/diagram/src/theme/applyTheme.ts:144 (setDiagramStyle)
- scenario: Build a shape with a heading row whose style assigns a serif family, then choose the Warning role under a sans-serif theme. The role edit passes through paintText, which replaces the heading family and triggers layout of the new face. Choosing a role should change the colors and outline associated with that role. A fresh build in the same role preserves the heading's explicit font.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: function
- cause: role-only writes reuse whole-theme font-family updates
- confidence: sure

## Applying the same theme erases effect wire type colors and control dashes
- where: packages/diagram/src/theme/themeWrites.ts:229 (connectorStroke)
- scenario: Draw a shipped effect look with two wire types, including a dashed control wire, under Night. Apply Night to the resulting live scene. The wire colors collapse to Night's ordinary connector color and the control dash disappears. The effect look draws those differences to encode wire type and control flow, including when built in Night.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: effect wire semantics are passed through a construction callback with no ownership recorded for retheming
- confidence: sure

## Locked text from older documents permanently misses a theme size step
- where: packages/diagram/src/theme/themeWrites.ts:173 (paintText)
- scenario: Load a document created before themeFontSize was recorded and lock a 12px body. Apply an 18px theme, unlock the body, and apply that theme again. The row stays at 12px because it missed its first stamp and now falls back to the document's 18px baseline. It should catch up on the first unlocked apply, as newly built text does.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: unstamped locked text falls back to a document baseline that advances while it is locked
- confidence: sure

## Files read

packages/diagram/src/theme/applyTheme.ts
packages/diagram/src/theme/fromTokens.ts
packages/diagram/src/theme/markerCheck.ts
packages/diagram/src/theme/resolve.ts
packages/diagram/src/theme/styleField.ts
packages/diagram/src/theme/themeEdit.ts
packages/diagram/src/theme/themeFile.ts
packages/diagram/src/theme/themeFixture.ts
packages/diagram/src/theme/themeWrites.ts
packages/diagram/src/theme/themes.ts
packages/diagram/src/theme/types.ts

<!-- done: 9 findings, files read: 11 -->
