## Stencil carry advertises an insertion gap that the drop ignores
- where: apps/chart/src/stencilDrop.ts:27 (dropStencil)
- scenario: Carry a Process between children of a container where the carry overlay shows an insertion line. The drop handler uses only the pointer coordinates and commits a centered stencil, with no use of the advertised insertion position or ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop preview and commit use different placement information
- confidence: likely

## A canceled theme preview destroys the redo available before the gesture
- where: apps/chart/src/theme/useThemeEdit.ts:38 (applyEdit)
- scenario: Insert a shape, undo it, drag the theme opacity slider long enough to see a preview, then press Escape. The preview pushes a real history entry and retires the original redo. Cancellation discards the preview's redo but cannot recover the shape insertion, which should still be redoable after a canceled gesture.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live preview writes into the undo stack
- confidence: sure

## Canceling a preview can reapply its color through a later theme edit
- where: apps/chart/src/theme/useThemeEdit.ts:69 (discardGesture)
- scenario: Preview a new default fill, add a role through ThemeEdit.change before committing the preview, then cancel. Adding the role copies the previewed default colors and records the entire previewed theme. Replaying those ops after the rewind restores the canceled fill, whereas the added role should survive with colors based on the restored theme.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replaying snapshots derived from provisional state
- confidence: sure

## Double-click creates connector labels in the wrong color for styled connectors
- where: apps/chart/src/useChartDiagram.tsx:26 (edgeLabel)
- scenario: Give an unlabeled connector the Accent role and double-click to enter a label. The explicit fill overrides the diagram action's role-aware lookup, so the label uses the generic label color until a theme or role operation recolors it. It should use the connector role's label color from creation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit label fill bypasses role resolution
- confidence: sure

## The role picker treats an unstyled connector as an explicitly styled shape
- where: apps/chart/src/theme/StylePanel.tsx:42 (StylePanel)
- scenario: Select a new connector together with a shape in the default role. The Role picker reports a shared Default role even though the connector uses the theme's connector style and explicitly assigning Default gives it the shape role's stroke and label colors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared fallback for different role resolution rules
- confidence: sure

## The Text size field accepts edits that disappear on an unlabeled connector
- where: apps/chart/src/theme/StylePanel.tsx:67 (StylePanel)
- scenario: Select a new unlabeled connector, enter 24 in Text size, and then double-click the connector to create its label. The edit records a size override flag with no text node to receive the size. The field remains blank until a label exists and the new label starts at the theme size. The control should either retain the requested size for the future label or be unavailable until there is text to size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text-size control includes connectors without a label
- confidence: sure

## The Style panel presents locked shapes as editable
- where: apps/chart/src/theme/StylePanel.tsx:35 (StylePanel)
- scenario: Select a shape and lock it while it remains selected, then change its fill in Style. The field is enabled but the diagram setter skips the locked node. Locked shapes should be excluded from editable values or shown with disabled controls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: panel eligibility omits the setters' lock check
- confidence: likely

## Chart test sessions never release their canvas font registration
- where: apps/chart/src/testing/chartSession.ts:32 (chartSession)
- scenario: Run suites using chartSession in a shared browser module instance. Each setup adds its own retained sans-serif registration, and teardown unmounts the app and clears storage without releasing the hold. A suite's registration should last only for that suite.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ignored font registration disposer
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

<!-- done: 8 findings, files read: 27 -->
