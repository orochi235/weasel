## Client pixel reads use the horizontal scale for both axes
- where: apps/chart/src/testing/canvasPixels.ts:19 (readClientPixels)
- scenario: Apply a CSS transform with unequal X and Y scales to a chart canvas in a browser test. The Y coordinates are converted with the horizontal buffer-to-client ratio, so color and ink assertions read a different row from the requested point or rectangle.
- evidence: read
- severity: low
- size: function
- cause: shared axis conversion ratio
- confidence: sure

## Canceling a theme preview can retain its colors through an intervening theme edit
- where: apps/chart/src/theme/useThemeEdit.ts:68 (discardGesture)
- scenario: Preview a fill change and let it apply, then use change to rename a role before canceling. The rename reads the preview theme and records a complete theme document value containing the preview fill. Cancel rewinds both entries, then replays the rename's complete value and restores the canceled fill. The rename should survive with the original fill.
- evidence: read
- severity: medium
- size: design
- cause: replay of theme snapshots containing preview values
- confidence: sure

## Canceling a theme preview erases older redo history
- where: apps/chart/src/theme/useThemeEdit.ts:38 (applyEdit)
- scenario: Undo an existing edit, drag a theme field long enough to publish a preview, then cancel. The recorded preview clears the existing redo branch, and cancellation drops the redo stack without restoring it. A canceled field gesture should preserve the edit that was redoable before the drag.
- evidence: read
- severity: medium
- size: design
- cause: preview writes directly to document history
- confidence: sure

## A new label ignores its connector's assigned role color
- where: apps/chart/src/useChartDiagram.tsx:26 (edgeLabel)
- scenario: Give an unlabeled connector an Accent role, then double-click and type a label. The action receives a fixed theme label fill, which overrides the diagram action's role-aware color. Applying a theme then recolors that same label by the connector's role, even though its role did not change.
- evidence: read
- severity: medium
- size: function
- cause: fixed fill bypasses role resolution
- confidence: sure

## An unstyled connector shows the same selected role as a connector assigned the default role
- where: apps/chart/src/theme/StylePanel.tsx:42 (StylePanel)
- scenario: Select a fresh connector under a theme whose connector stroke differs from the default role's stroke. The panel shows the default-role swatch as selected, even though the connector uses the theme's separate connector style. Explicitly assigning the default role changes its stroke and label color, yet the panel displays the same selected value in both states.
- evidence: read
- severity: medium
- size: function
- cause: shape role fallback reused for connectors
- confidence: sure

## A carried pool previews a container that cannot receive it
- where: apps/chart/src/stencilDrop.ts:36 (stencilDrop)
- scenario: Drag a Pool stencil over the body of a Container. The contribution's generic target finder tests admission as a shape and outlines that container as the destination. The stencil insert checks the actual pool role and inserts on the page outside the container hierarchy.
- evidence: read
- severity: medium
- fix: apps/chart/src/stencilDrop.ts, packages/diagram/src/itemDrop.ts, packages/diagram/src/itemDropTarget.ts
- size: design
- cause: carry preview lacks the stencil's container role
- confidence: sure

## Hand-set colors use the diagram library fallback when the chart uses its own fallback
- where: apps/chart/src/theme/StylePanel.tsx:49 (StylePanel)
- scenario: Open a saved chart with an unavailable theme ID. The chart and Style panel resolve to Paper, but applying a stroke to a shape with no stroke asks setDiagramColor to choose its own fallback, Night, for the new stroke's width and dash. Style edits should use the theme displayed by the chart.
- evidence: read
- severity: low
- size: line
- cause: resolved theme omitted from the color edit
- confidence: likely

## Files read

apps/chart/src/stencilDrop.ts
apps/chart/src/templates/TemplateDialog.tsx
apps/chart/src/templates/templateDialog.css
apps/chart/src/testIcons.ts
apps/chart/src/testing/canvasPixels.ts
apps/chart/src/testing/chartSession.ts
apps/chart/src/testing/choose.ts
apps/chart/src/testing/mountChartApp.tsx
apps/chart/src/testing/pointer.ts
apps/chart/src/testing/savedChart.ts
apps/chart/src/testing/toolName.ts
apps/chart/src/theme/StylePanel.tsx
apps/chart/src/theme/ThemePanel.tsx
apps/chart/src/theme/ThemeRoles.tsx
apps/chart/src/theme/applyChartTheme.ts
apps/chart/src/theme/stylePanel.css
apps/chart/src/theme/themeCommands.tsx
apps/chart/src/theme/themeFields.tsx
apps/chart/src/theme/themePanel.css
apps/chart/src/theme/useThemeEdit.ts
apps/chart/src/toolbar/ChartToolbar.tsx
apps/chart/src/toolbar/toolbar.css
apps/chart/src/toolbar/toolbarAssets.ts
apps/chart/src/useChartDiagram.tsx
apps/chart/src/useChartSnap.ts
apps/chart/src/useReplacedCount.ts
apps/chart/src/workspace.css

<!-- done: 7 findings, files read: 27 -->
