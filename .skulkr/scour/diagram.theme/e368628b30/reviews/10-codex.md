## Unlocking a connector after a theme change leaves its old markers and trim installed
- where: packages/diagram/src/theme/themeWrites.ts:212 (reEnded)
- scenario: Draw an ordinary connector under a theme with an arrow and no trim. Lock it, apply a theme with no end marker and an end trim of 0.8, unlock it, and reapply that theme. The arrow and full stroke survive because the connector is now compared to the already-saved second theme. Reapplying should bring its theme-owned ends and trim up to date.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: design
- cause: connector ends infer ownership from the current document theme without remembering the theme a locked connector last received
- confidence: sure

## Editing a locked connector label's size freezes its old size against subsequent themes
- where: packages/diagram/src/theme/applyTheme.ts:265 (setDiagramFontSize)
- scenario: Lock the label of an unlocked connector, then set the connector's font size. The connector acquires ownFont size while writeAll skips the locked label. Once unlocked, that label keeps its original size through a theme font change because the skipped edit claimed ownership. An edit that leaves the label untouched should leave its theme size ownership intact.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: font ownership is set on the connector before checking which labels can be written
- confidence: sure

## Applying a theme can save a custom theme the same scene subsequently rejects
- where: packages/diagram/src/theme/applyTheme.ts:107 (applyDiagramTheme)
- scenario: Apply a typed custom theme created by diagramThemeFromTokens with opts.name set to an empty form value. The scene is recolored and the theme saved, but diagramThemeOf rejects the empty name and resolves Night. A following role change uses Night against the custom-colored scene. The theme edit should prevent a mismatch between the applied and stored look.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/fromTokens.ts
- size: function
- cause: the apply path writes a whole theme without checking that the document resolver accepts it
- confidence: sure

## Applying a theme or choosing a role erases requirement connectors' dashes
- where: packages/diagram/src/theme/themeWrites.ts:229 (connectorStroke)
- scenario: Draw a connector in Chart's Requirement diagram type. diagramTypeEdgeStroke supplies [4, 4] and commitEdgeToScene stores it without ownLine. Switch between two shipped themes, or choose an accent role on the connector. restroked deletes the dash because the theme has none, turning the required dashed relationship solid.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramTypes/edge.ts, packages/diagram/src/connect.ts, apps/chart/src/useChartDiagram.tsx
- size: design
- cause: the type's dash override is committed without ownership metadata
- confidence: sure

## A connector can lose its diagram type's marker even without a lock
- where: packages/diagram/src/theme/themeWrites.ts:213 (reEnded)
- scenario: In Chart's BPMN diagram type, a drawn connector starts with the type's explicit arrow while using Paper, whose default is also an arrow. Apply a custom theme with markerEnd null. The connector loses its arrow because the type override happens to equal Paper's value, despite the type explicitly owning that marker.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramTypes/edge.ts, packages/diagram/src/connect.ts, apps/chart/src/useChartDiagram.tsx
- size: design
- cause: equality with the prior theme cannot distinguish an explicit type override
- confidence: sure

## Retheming anchored text marks overwrites explicit author colors
- where: packages/diagram/src/theme/themeWrites.ts:305 (themeWrites)
- scenario: Build a node with a text mark specifying color, as the effect lanes builder does to color-code its type labels. Apply a different theme. ownerOf finds the anchor's shape, and rowColor substitutes the shape role's general text color for the mark's explicit color. Building the equivalent data under the destination theme uses the explicit mark color.
- evidence: read
- severity: medium
- fix: packages/diagram/src/marks.ts
- size: design
- cause: anchored marks fall through to row styling with no per-mark paint ownership
- confidence: sure

## Theme-owned path marks and empty slot frames keep the previous stroke color
- where: packages/diagram/src/theme/themeWrites.ts:293 (themeWrites)
- scenario: Build a Paper node with a path mark omitting fill and stroke, or an identified slot row without an image. markSpecs and slotData paint those outlines using the node's style stroke. Switch to Night or pick an accent role. The node outline updates but the dependent mark or slot frame retains the old stroke, unlike a fresh build in the new look.
- evidence: read
- severity: medium
- fix: packages/diagram/src/marks.ts, packages/diagram/src/fromData.ts
- size: design
- cause: mark traits are all skipped and do not distinguish inherited strokes from explicit ones
- confidence: sure

## Increasing text size on a body with a slot leaves its rows in their old boxes
- where: packages/diagram/src/theme/applyTheme.ts:84 (writeAll)
- scenario: Build a shape with a text row and a slot row using diagramScene, then set its font size from 12 to 32. Text data changes, but bodyLayoutOf gave the shape a fixed record and relayoutBodies skips it, so the original row and body bounds remain and the larger text can overlap the neighboring slot. The same resize on a text-only body grows and restacks it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRelayout.ts
- size: design
- cause: theme edits change faces on bodies the relayout path cannot handle
- confidence: sure

## Editing text color on a locked label can make its old color permanent
- where: packages/diagram/src/theme/applyTheme.ts:233 (setDiagramColor)
- scenario: Lock a connector's only label and set the unlocked connector's text color. The label skips the paint write, but the connector records ownStyle text. Unlock the label and apply a theme with a different label color. The old label color stays because the skipped edit marked it as author-owned.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/themeWrites.ts
- size: design
- cause: text paint ownership is recorded even when every target is locked
- confidence: sure

## Theme validation accepts marker paints with malformed opacity
- where: packages/diagram/src/theme/markerCheck.ts:24 (isMarkerPaint)
- scenario: Load a theme JSON file with an inline arrow drawing whose fill is {"color":"#123456","opacity":"50%"}. The file reports success and delivers that string as a Paint opacity, which the solid renderer multiplies into the alpha and produces NaN. The loader should report the malformed marker paint.
- evidence: read
- severity: medium
- fix: packages/paint/src/isPaint.ts
- size: function
- cause: marker paint validation delegates to shape checks that do not validate opacity
- confidence: sure

## Replacing a theme's role palette can make building a plain node throw
- where: packages/diagram/src/theme/types.ts:58 (defaultRoleStyle)
- scenario: Copy Paper and replace its roles with a palette containing only a new task role. Forget to change defaultRole from default, and pass the typed theme directly to diagramScene with an unstyled node. defaultRoleStyle returns undefined as NodeStyle and node construction dereferences its fill. This path should surface the missing default role at the theme boundary or require a valid default in the type.
- evidence: read
- severity: medium
- fix: packages/diagram/src/fromData.ts, packages/diagram/src/theme/resolve.ts
- size: design
- cause: the type does not tie defaultRole to the palette and direct theme consumers assume the lookup succeeds
- confidence: sure

## Changing theme fonts leaves anchored headings measured in the old face
- where: packages/diagram/src/theme/applyTheme.ts:85 (writeAll)
- scenario: Build a cluster with a title and a heading field, then apply a custom theme raising the font from 12 to 24. Both heading nodes get new font sizes, but their old measured boxes and vertical offsets remain. The fields can overlap the enlarged title, and the cluster retains its original heading inset. The equivalent fresh build measures and spaces the heading in the larger face.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataClusters.ts, packages/diagram/src/clusterBox.ts
- size: design
- cause: face changes refit body rows and connector text but omit anchored headings and their reserved space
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

<!-- done: 12 findings, files read: 11 -->
