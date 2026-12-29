## SVG title and download name can refer to different page names
- where: apps/chart/src/exportCommands.ts:56 (useExportCommands)
- scenario: Start a page SVG export and rename the page while export is waiting for fonts. The region source picks up the new page name for the download filename, but the explicit SVG title was captured before that wait and retains the old name. Both should describe the revision drawn.
- evidence: read
- severity: low
- fix: apps/chart/src/exportCommands.ts
- size: function
- cause: title captured before the export revision is read
- confidence: sure

## Added diagram pages inherit the original chart's connector defaults
- where: apps/chart/src/useChartDiagram.tsx:65 (useChartDiagram)
- scenario: Start a Flowchart and add a Network page through Add Page. The template records the page's Network type and adds its stencils. Connecting two devices on that page still uses the chart's default avoidance router and theme arrowhead, while a Network created through New Chart uses straight links without arrowheads. Both port drags and the Connector tool use the chart-wide defaults.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/useChartDiagram.tsx
- size: design
- cause: connector defaults resolve the document type without the source page
- confidence: sure

## Auto layout ignores the diagram type of an added page
- where: apps/chart/src/useChartDiagram.tsx:67 (useChartDiagram)
- scenario: Start a Flowchart, add an Org Chart page, and draw a hierarchy on it. Auto layout stays disabled because the original Flowchart type has no layout. Starting with an Org Chart instead enables tree layout, but adding a Mind Map page then applies that same tree algorithm to the map. The layout engine already partitions the graphs by page, and the template metadata identifies the intended type for each page.
- evidence: read
- severity: medium
- fix: apps/chart/src/autoLayout.ts, apps/chart/src/useChartDiagram.tsx
- size: design
- cause: all page graphs share a single document-level layout algorithm
- confidence: sure

## PDF export keeps an old page order while drawing the later revision
- where: apps/chart/src/exportCommands.ts:74 (usePdfCommand)
- scenario: Start exporting a multipage chart while a font is loading, then reorder the page tabs. The export retries against the revised scene and page positions, but pageRegionsSource retains the old ordered list of IDs, so the PDF prints the pages in their former order. The PDF should follow the page order of the revision it draws.
- evidence: read
- severity: low
- fix: apps/chart/src/exportCommands.ts
- size: line
- cause: page enumeration captured before revision selection
- confidence: sure

## Changing the target of an open Page Setup dialog keeps the previous page's dimensions
- where: apps/chart/src/pages/PageSetupDialog.tsx:28 (SetupDialog)
- scenario: Invoke chart.page.setup with the ID of a landscape page, then invoke the same command with the ID of a portrait page while the dialog is open. The heading and Apply target change, but the initialized state survives the retarget. Apply can resize the second page to the first page's dimensions even when the user has edited nothing. The draft should be initialized for the new page.
- evidence: read
- severity: low
- fix: apps/chart/src/pages/ChartPageStrip.tsx
- size: line
- cause: page identity omitted from the dialog's component key
- confidence: sure

## Sequence text editing accepts edits to a sequence that cannot be rebuilt
- where: apps/chart/src/ChartWorkspace.tsx:50 (isEditableText)
- scenario: Open a saved chart with a sequence whose participant figure is locked and whose message label is unlocked. Double-click that message label and enter new text. The editor admits the label, then foldSequenceText undoes the label write and commitSequence refuses to rebuild the sequence because another part is locked. The user can type and commit an edit the chart immediately discards. The lock check should prevent opening that edit.
- evidence: read
- severity: low
- fix: apps/chart/src/ChartWorkspace.tsx
- size: function
- cause: editor admission checks the text node while sequence mutation checks the whole sequence
- confidence: sure

## Imported path marks have no diagram mark painter on the canvas

- where: apps/chart/src/useChartDiagram.tsx:59 (useChartDiagram)
- scenario: Import a Diagram JSON graph with a node whose marks include a path such as `M0 0L1 1`. The format keeps the mark and documentSpecs builds a derived RectPose node for it. Chart mode registers the diagram body and plot painters and omits registerMarkShape, so the path mark cannot be painted on the canvas or by the PNG export. SVG export supplies the mark painter itself and shows the mark.
- evidence: read
- severity: medium
- fix: apps/chart/src/useChartDiagram.tsx
- size: line
- cause: missing registration for the path-mark trait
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

<!-- done: 7 findings, files read: 46 -->
