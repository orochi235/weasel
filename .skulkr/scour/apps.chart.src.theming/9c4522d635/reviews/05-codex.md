## A failed carry assertion leaves the synthetic pointer pressed
- where: apps/chart/src/testing/pointer.ts:62 (carryStencil)
- scenario: A browser test checks the drag ghost in the before callback and the assertion throws. The helper skips pointerup, leaving the carry active during failure cleanup. It should terminate the synthetic gesture even when the callback fails.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pointer release follows an unguarded callback
- confidence: sure

## Theme edits use the diagram fallback when changing a shape's stroke
- where: apps/chart/src/theme/StylePanel.tsx:49 (StylePanel)
- scenario: In a chart with no saved theme, set a stroke color on a shape whose role supplies no existing stroke. The setter synthesizes the stroke width and dash using its own diagram fallback, although the panel displays roles from the chart's Paper fallback. The setter should receive the same theme as the role control.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: theme option omitted from the color edit
- confidence: likely

## Canceling a preview can restore the canceled color through another edit
- where: apps/chart/src/theme/useThemeEdit.ts:67 (discardGesture)
- scenario: Preview a theme fill on a shape, change that shape's stroke through the Style panel while the preview is active, then cancel the preview. The stroke update stores the full node data including its preview fill. Replaying that update after rewinding restores the canceled fill, even though the document theme has reverted. Only the stroke change should survive.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: replaying whole-node writes captured against preview state
- confidence: sure

## Applying a theme redraws locked plots
- where: apps/chart/src/theme/applyChartTheme.ts:15 (applyChartTheme)
- scenario: Apply a different theme in a scene with a locked plot root. The plot path rebuilds its marks and updates its palette without checking the lock, while the diagram path preserves locked nodes. The locked plot should keep its appearance too.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: plot redraw bypasses the theme lock check
- confidence: likely

## Undoing a live theme preview before cancel leaves it available to redo
- where: apps/chart/src/theme/useThemeEdit.ts:56 (discardGesture)
- scenario: After a color preview writes its first frame, invoke Undo through the chart's history while the field is still editing, then cancel the field. The preview is on the redo stack, so the scan of the undo stack finds zero entries and returns. Redo can now reapply the canceled preview.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: gesture cleanup only examines the undo stack
- confidence: sure

## Chart test sessions retain canvas font registrations after teardown
- where: apps/chart/src/testing/chartSession.ts:32 (chartSession)
- scenario: Each test module that calls chartSession acquires an explicit sans-serif registration. The returned release function is discarded and the session cleanup only unmounts the app and clears storage. A completed session leaves an explicit registration and its hold count behind for the life of that browser context.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: font registration disposer is discarded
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
