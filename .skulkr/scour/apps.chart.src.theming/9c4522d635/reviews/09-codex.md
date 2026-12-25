## Canceling a live theme edit can restore the canceled value through another theme edit
- where: apps/chart/src/theme/useThemeEdit.ts:67 (discardGesture)
- scenario: Preview a new role fill, then use the independently registered Format theme command to import a theme or make a whole-theme role change before canceling the preview. In the role-change case the later change is computed from the preview theme, and its document op sets that entire theme. Cancel undoes both entries, then replays that full theme snapshot, restoring the canceled fill along with the role change. Only the role change should survive.
- evidence: read
- severity: medium
- fix: apps/chart/src/theme/applyChartTheme.ts
- size: design
- cause: replaying absolute snapshots that include preview state
- confidence: sure

## An unlabeled connector accepts a text-size edit without retaining the size
- where: apps/chart/src/theme/StylePanel.tsx:66 (StylePanel)
- scenario: Draw a connector, select it before adding a label, and enter 28 in Text size. setDiagramFontSize marks the connector as owning its size but only writes a size to existing label nodes, so the field still has no value and a subsequently created label takes the theme size. Disable the field for unlabeled connectors or retain and use the requested size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/theme/applyTheme.ts
- size: function
- cause: text size control includes connectors with no size-bearing text
- confidence: sure

## Canceling a theme preview destroys the chart's preexisting redo action
- where: apps/chart/src/theme/useThemeEdit.ts:38 (applyEdit)
- scenario: Add a shape, undo it, then drag a theme color until a preview frame applies and press Escape. The preview writes a regular history entry, which retires the existing redo stack in Chart's nonbranching history. Cancel removes the preview from undo and redo, but the shape can no longer be redone. The abandoned gesture should leave the previous redo available.
- evidence: read
- severity: medium
- fix: apps/chart/src/theme/applyChartTheme.ts
- size: design
- cause: preview writes directly into committed history
- confidence: sure

## A connector's new label ignores the role selected for the connector
- where: apps/chart/src/useChartDiagram.tsx:26 (edgeLabel)
- scenario: Give a connector a role whose stroke differs from the theme's label color, then double-click the connector to add a label. The chart supplies an explicit fill, which wins over the label action's role-derived color. Assigning the same role to a connector that already has a label colors it with the role stroke instead.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: fill override bypasses role resolution
- confidence: sure

## The Note drag preview ignores the active sequence font
- where: apps/chart/src/useChartDiagram.tsx:85 (useChartDiagram)
- scenario: Open a Sequence template, enlarge the theme font, and use the Note tool to drag a note across lifelines. The tool receives only a measurer, so createDrawNoteAction computes the preview box with sequenceLayout's default font. The commit derives the font from the document theme, so the note lands in a box that differs from the preview.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: preview and commit resolve the sequence font differently
- confidence: sure

## Stencil drops ignore the insertion position shown in a reorderable container
- where: apps/chart/src/stencilDrop.ts:28 (dropStencil)
- scenario: In a chart with a reorderable container, carry a Process into the first gap among its members. The carry contribution previews that gap and reports its index. Chart passes only the pointer coordinates and stencil kind to insert.commit, which appends the new member to its parent. The member order disagrees with the advertised insertion position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencilTool.ts
- size: design
- cause: dropping the reported member index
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
