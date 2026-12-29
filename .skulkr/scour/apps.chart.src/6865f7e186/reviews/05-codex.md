## SVG exports can use two names for the same page
- where: apps/chart/src/exportCommands.ts:56 (useExportCommands)
- scenario: Start exporting a page whose font or paint is still loading, then rename the page before the export captures the revision it draws. The download uses the new page name from the region source, but its SVG title is the old name passed to exportPageSvg. Both should name the page in the exported revision.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/pageSvg.ts
- size: function
- cause: SVG title captured before the export revision
- confidence: sure

## A PDF export can omit pages added while it prepares to draw
- where: apps/chart/src/exportCommands.ts:74 (usePdfCommand)
- scenario: Start Pages as PDF on a chart that still has a font or paint loading, then add a page before capture finishes. The export draws the later chart revision, but pageRegionsSource captured only the original page IDs. The new page is missing from an export advertised as all pages. Reordering during the wait similarly leaves the PDF in the old order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: page list captured separately from the drawn revision
- confidence: sure

## Carrying a stencil ignores the snap suspension key
- where: apps/chart/src/stencilDrop.ts:15 (landingDelta)
- scenario: Enable Snap to grid, carry a Process stencil from Shapes, and hold Ctrl while releasing it near a grid line. The stencil still jumps to the line because the drop supplies suspend: false. Drawing a stencil or moving one already on the canvas honors the same Ctrl modifier through snapMods.
- evidence: read
- severity: medium
- fix: packages/diagram/src/itemDrop.ts
- size: function
- cause: drop release modifiers omitted from the snap query
- confidence: sure

## Deleting a fitted middle page sends the view to the first page
- where: apps/chart/src/pages/useFittedView.ts:50 (useFittedView)
- scenario: In a three-page chart, visit page 2, press Fit page, then delete page 2. The fitted ID disappears and the view immediately fits page 1, so the page-visit logic sees page 1 in view and selects it. The page that took the deleted tab's place, the old page 3, should be shown.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts
- size: function
- cause: missing fitted page falls back to index zero
- confidence: sure

## Adding a different diagram template keeps the original page's connector defaults
- where: apps/chart/src/ChartWorkspace.tsx:103 (ChartWorkspace)
- scenario: Start with a flowchart, then use Add Page to make a Network page. The page records the Network type and the Shapes panel offers its devices. Connect two devices there and the default is still an avoid-routed flowchart connector instead of the straight unmarked link that the Network template gives the same page when created through New Chart.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartDiagram.tsx
- size: design
- cause: connector defaults resolve the document type for every page
- confidence: sure

## Diagram-format export silently drops standalone text
- where: apps/chart/src/importExport.tsx:48 (exportChart)
- scenario: Add standalone text with the Text tool on a flowchart page and export it as Mermaid or draw.io. The diagram conversion skips the text node because it has no diagram trait. The download leaves out the annotation without telling the user.
- evidence: read
- severity: medium
- fix: packages/diagram-formats/src/fromScene.ts
- size: function
- cause: unsupported canvas content bypasses the export warning path
- confidence: sure

## The stencil browser helper can drag a different stencil with the same label
- where: apps/chart/src/testing/pointer.ts:54 (carryStencil)
- scenario: Show both the Mind map and State groups, with Mind map first, and call carryStencil('state-note', to). Both groups have a Note button. The helper selects the first Note in the whole Shapes sidebar and carries floating-note, so the test interacts with the wrong stencil.
- evidence: read
- severity: low
- fix:
- size: function
- cause: lookup loses the stencil's group when converting its ID to a label
- confidence: sure

## Auto layout is unavailable on an org-chart page added to a flowchart
- where: apps/chart/src/useChartDiagram.tsx:67 (useChartDiagram)
- scenario: In a flowchart document, add an Org chart page and draw a manager with two reporting lines. Auto layout is disabled even with the org chart in view because the command is registered with the document's flowchart type, which has no layout. The same page created with New Chart has a tree layout.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/autoLayout.ts
- size: design
- cause: a document-wide algorithm determines layout availability for typed pages
- confidence: sure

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
<!-- done: 8 findings, files read: 46 -->
