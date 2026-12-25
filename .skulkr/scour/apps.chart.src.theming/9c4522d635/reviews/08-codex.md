## Dropping a stencil ignores the insertion slot shown by the preview
- where: apps/chart/src/stencilDrop.ts:22 (dropStencil)
- scenario: Drag a Process stencil between two members of a reorderable container. The carry preview computes and draws an insertion gap, but the commit passes only the point and stencil kind to the insert dependency. The container is resolved again and the new member is appended in scene order instead of being inserted at the advertised index.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencilTool.ts
- size: function
- cause: drop index discarded
- confidence: sure

## Canceling a live theme edit can restore its preview through another theme edit
- where: apps/chart/src/theme/useThemeEdit.ts:51 (discardGesture)
- scenario: A live Default fill preview applies, then a concurrent theme change such as Add role runs before the preview is canceled. The latter computes a complete custom theme from the preview and records that full document value. Cancel rewinds both entries and replays the Add role ops, restoring the canceled fill along with the added role. The role should persist with the original fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay uses full values captured from the preview
- confidence: sure

## Styling the text of an unlabeled connector silently drops the chosen color
- where: apps/chart/src/theme/StylePanel.tsx:63 (StylePanel)
- scenario: Select a freshly drawn connector with no label and choose a Text color. The panel enables the control and sends the edit, but there is no label to paint. The diagram code stores a fallback text color only for shapes. The connector shows no chosen color and double-clicking to create its label starts in the theme color instead. The control should either expose a color that can be retained or be disabled for that connector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text color control enabled for connectors with no label
- confidence: sure

## New connector labels ignore the connector's role color
- where: apps/chart/src/useChartDiagram.tsx:26 (edgeLabel)
- scenario: Apply Accent to an unlabeled connector, then double-click it and type a label. The chart passes an unconditional fill override, so the label uses the global label color. The diagram action's normal path uses the Accent stroke for its label, as it does for connectors with a role elsewhere.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional fill masks connector role
- confidence: sure

## Imported role header colors cannot be edited in the Theme panel
- where: apps/chart/src/theme/themeFields.tsx:20 (ThemeBox)
- scenario: Import a valid theme with an explicit Default role header color, then edit Default fill in the Theme panel. A shape with a header still uses the explicit header color, and the panel exposes only fill, stroke, and text. There is no control to change the visible header color even though the panel offers to edit every theme color.
- evidence: read
- severity: low
- fix: apps/chart/src/theme/ThemeRoles.tsx
- size: function
- cause: box fields omit header overrides
- confidence: sure

## The canvas disappears in a narrow workspace
- where: apps/chart/src/workspace.css:14 (.wc-sidebar)
- scenario: Open the chart in a window 450 CSS pixels wide. The 200px and 260px sidebars both refuse to shrink, so the stage resolves to zero width and ChartWorkspace skips mounting SceneCanvas. Both panels remain in the row while the chart itself is unavailable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed sidebar widths consume the available row
- confidence: sure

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
<!-- done: 6 findings, files read: 27 -->
