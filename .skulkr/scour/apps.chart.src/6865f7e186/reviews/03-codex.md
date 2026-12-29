## An SVG can use two different names for the same page
- where: apps/chart/src/exportCommands.ts:56 (useExportCommands)
- scenario: Start an SVG export and rename the page while export capture is warming its resources. Capture retries against the renamed revision and the download uses the new name, but the SVG title was passed as the original name. Both names should come from the revision drawn.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/pageSvg.ts
- size: function
- cause: SVG title captured before the export revision is read, and the diagram SVG wrapper strips the region name
- confidence: sure

## An all-pages PDF can omit a newly added page or retain the old page order
- where: apps/chart/src/exportCommands.ts:74 (usePdfCommand)
- scenario: Start a PDF export of pages A and B, then add C or move B ahead of A while the export warms resources. Capture retries on the latest revision, but pageRegionsSource still uses the original list of IDs in the original order. Deleting B during the wait instead makes the retry throw. An all-pages export should get its page list and order from the same revision as its contents.
- evidence: read
- severity: low
- fix: apps/chart/src/exportCommands.ts
- size: line
- cause: page membership and order captured outside the export revision
- confidence: sure

## Diagram format exports silently drop standalone text authored in Chart
- where: apps/chart/src/importExport.tsx:48 (exportChart)
- scenario: Use the Text tool to add a heading beside a flowchart and choose File › Export › As Mermaid or Draw-style XML. documentFromScene skips the heading because it has no diagram trait and emits no warning. The downloaded diagram omits it, and the command should report the omission if the format cannot carry it.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/fromScene.ts
- size: function
- cause: unsupported canvas content bypasses export diagnostics
- confidence: sure

## A page added from a different diagram template uses the original chart's connector defaults
- where: apps/chart/src/useChartDiagram.tsx:65 (useChartDiagram)
- scenario: Start a flowchart, add a Network page from Add Page, then join devices on that page. The Network template records its type on the page and supplies its stencils, but both connector creation paths still use the flowchart's avoid router and stroke. Network links are meant to be straight and unmarked. Starting with a Network document or adding a Network page to another document should give the same defaults on that page.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, packages/diagram/src
- size: design
- cause: connector defaults resolve from the document's type instead of the source page's type
- confidence: sure

## Auto layout follows the original chart type on pages of a different type
- where: apps/chart/src/useChartDiagram.tsx:67 (useChartDiagram)
- scenario: Start a flowchart, add an Org chart page, and draw employee cards on it. Arrange › Auto layout stays disabled because the document type is Flowchart, although the Org chart type declares a tree layout. Starting with an Org chart and adding a flowchart has the opposite problem: the tree action plans layout for each graph page, including the flowchart.
- evidence: read
- severity: medium
- fix: apps/chart/src/autoLayout.ts, packages/diagram/src/layoutAction.ts
- size: design
- cause: one document-wide layout algorithm applied to a mixed-type page run
- confidence: sure

## Visiting a page stops it fitting when the workspace resizes
- where: apps/chart/src/ChartWorkspace.tsx:113 (ChartWorkspace)
- scenario: Click the second page tab and then narrow the window. The tab visit fits that page through usePages, which sends the result to setView. In useFittedView that setter records a manual move, so the render after a resize uses the old fit and may crop the page. Fitting the same page with the toolbar immediately before resizing keeps it in view.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts, apps/chart/src/pages/useFittedView.ts, packages/editor/src/usePageVisit.ts
- size: design
- cause: page navigation and manual viewport moves share a setter that discards fit state
- confidence: sure

## An open text edit can overwrite a replacement chart's label
- where: apps/chart/src/ChartWorkspace.tsx:131 (ChartWorkspace)
- scenario: Start opening a saved copy of the current chart, then edit a label while the file is still being read. When Open applies, it replaces the nodes in the same scene object and may reuse the label ID from the saved copy. The text editor's scene-swap check sees the same scene, so ending the edit can write the old chart's draft into the loaded copy. The edit should end at the chart replacement boundary.
- evidence: read
- severity: medium
- fix: apps/chart/src/chartPersistence.ts
- size: design
- cause: editor lifetime follows scene identity across replacement of its document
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

<!-- done: 7 findings, files read: 46 -->
