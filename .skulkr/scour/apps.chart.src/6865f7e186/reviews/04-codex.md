## Renaming a page during SVG export leaves the old title inside the SVG
- where: apps/chart/src/exportCommands.ts:56 (useExportCommands)
- scenario: Start an SVG export that waits for assets, then rename the page before the export reads its drawing revision. The region source updates the download filename, but the title was already passed as the old string, so the SVG and its filename disagree.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/pageSvg.ts
- size: function
- cause: SVG title captured before the export reads its revision
- confidence: sure

## Page Setup cannot keep a landscape choice for a square custom size
- where: apps/chart/src/pages/PageSetupDialog.tsx:30 (SetupDialog)
- scenario: Set a custom page to 800 × 800, choose Landscape, then pick US Letter. The orientation immediately reads Portrait again and Letter is set to 816 × 1056. A square has no long side, so the chosen orientation should be kept for the next paper choice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit orientation recomputed from equal sides
- confidence: sure


## PDF export keeps the old page order when the chart is reordered during export
- where: apps/chart/src/exportCommands.ts:74 (usePdfCommand)
- scenario: Export pages A, B to PDF while an asset is still loading, then move B ahead of A. The export draws the later revision, but pageRegionsSource maps the click-time list of IDs in A, B order even though the drawn revision orders them B, A. A page added while waiting is likewise omitted from the export of every page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whole-document export captures page membership and order before the drawing revision
- confidence: sure

## Carrying a stencil ignores the suspend-snapping modifier
- where: apps/chart/src/stencilDrop.ts:15 (landingDelta)
- scenario: Enable Snap to grid and hold Ctrl before releasing a Process stencil at an off-grid position. The carry action accepts Ctrl but the final move snap uses suspend: false, so the stencil shifts onto a grid line. Holding Ctrl during a canvas move or insert suspends snapping under the shared snap modifier roles.
- evidence: read
- severity: medium
- fix: packages/diagram/src/itemDrop.ts
- size: function
- cause: the carry discards release modifiers before requesting a snap
- confidence: sure

## The first page stops automatically fitting after a visit through the page strip
- where: apps/chart/src/ChartWorkspace.tsx:114 (ChartWorkspace)
- scenario: Start with the first page fitted, visit the second page and then the first using the tabs, and shrink the window. The page can now be clipped. The tab uses the same setView that records a manually moved view, so the fit becomes a fixed transform and later workspace sizes are ignored. Using Fit page on the same tab restores automatic fitting.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts, packages/editor/src/usePages.ts, packages/editor/src/usePageVisit.ts
- size: design
- cause: page navigation and manual camera movement share one setter
- confidence: sure

## Generic resize handles can change a plot mark independently of its data
- where: apps/chart/src/ChartWorkspace.tsx:107 (ChartWorkspace)
- scenario: Create a bar chart, deep-select a bar with Mod+Alt, and use a selection resize handle. The resize policy allows the derived mark, so the drawn bar can change height while its value in the Data panel stays the same. Editing a value later rebuilds the marks from the data and discards the resize.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize eligibility excludes derived diagram parts but admits derived plot marks
- confidence: likely

## Files read

apps/chart/src/App.tsx
apps/chart/src/ChartWorkspace.tsx
apps/chart/src/NewChartDialog.tsx
apps/chart/src/PlotDataSection.tsx
apps/chart/src/SequenceEdits.tsx
apps/chart/src/SequencePanel.tsx
apps/chart/src/StencilPanel.tsx
apps/chart/src/app.css
apps/chart/src/autoLayout.ts
apps/chart/src/chartCommands.ts
apps/chart/src/chartDocument.ts
apps/chart/src/chartPersistence.ts
apps/chart/src/exportCommands.ts
apps/chart/src/icons.gen.ts
apps/chart/src/icons.table.ts
apps/chart/src/importExport.tsx
apps/chart/src/main.tsx
apps/chart/src/menuBar.ts
apps/chart/src/modes.ts
apps/chart/src/page.css
apps/chart/src/pages/AddPageDialog.tsx
apps/chart/src/pages/ChartPageStrip.tsx
apps/chart/src/pages/PageSetupDialog.tsx
apps/chart/src/pages/useChartPages.ts
apps/chart/src/pages/useFittedView.ts
apps/chart/src/prefs.ts
apps/chart/src/reportFailure.ts
apps/chart/src/stencilDrop.ts
apps/chart/src/stencilLook.ts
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
apps/chart/src/toolbar/ChartToolbar.tsx
apps/chart/src/toolbar/toolbar.css
apps/chart/src/toolbar/toolbarAssets.ts
apps/chart/src/useChartDiagram.tsx
apps/chart/src/useChartSnap.ts
apps/chart/src/useReplacedCount.ts
apps/chart/src/workspace.css
<!-- done: 6 findings, files read: 46 -->
