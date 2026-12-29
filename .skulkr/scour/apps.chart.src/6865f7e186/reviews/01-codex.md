## SVG exports can use different names for the file and its embedded title
- where: apps/chart/src/exportCommands.ts:56 (useExportCommands)
- scenario: Start an SVG export and rename the shown page while the exporter loads. The region reader updates the download filename to the new page name, but the SVG title was already passed as a string with the old name. Both should name the revision drawn.
- evidence: read
- severity: low
- fix: apps/chart/src/exportCommands.ts
- size: function
- cause: title captured before the region is read
- confidence: likely

## PDF export can omit newly added pages or use the old page order
- where: apps/chart/src/exportCommands.ts:74 (usePdfCommand)
- scenario: Start exporting a multipage chart while a font is loading, then add a page or reorder the tabs. The exporter retries against the newer document, but pageRegionsSource captured the original IDs in their original order. The resulting PDF omits the new page or retains the old order. It should use the page run from the same revision it draws.
- evidence: read
- severity: medium
- fix: apps/chart/src/exportCommands.ts
- size: function
- cause: page membership and order captured before export settles
- confidence: sure

## Deleting a fitted middle page jumps to the first page
- where: apps/chart/src/pages/useFittedView.ts:50 (useFittedView)
- scenario: In a four-page chart, visit the third tab, click Fit page, then delete that page. The missing fit target falls back to page one. The page navigation contract chooses the page that took the deleted page's place, which is the old fourth page.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useFittedView.ts, apps/chart/src/pages/useChartPages.ts
- size: design
- cause: missing fit target falls back without its former index
- confidence: sure

## Editing a sticky note hides its paper
- where: apps/chart/src/ChartWorkspace.tsx:135 (ChartWorkspace)
- scenario: Insert a sticky note and double-click to edit it. The workspace sets the entire note's canvas alpha to zero, including its yellow paper. The host editor already asks SceneCanvas to suppress the glyphs while keeping the note background drawn.
- evidence: read
- severity: low
- fix: apps/chart/src/ChartWorkspace.tsx
- size: function
- cause: whole-node opacity duplicates glyph suppression
- confidence: sure

## Typing a zoom below 10% can zoom in on an already fitted page
- where: apps/chart/src/toolbar/ChartToolbar.tsx:29 (useToolbarBinding)
- scenario: Fit a large custom page so the toolbar reads 7%, then type 6%. The number field has a 10% minimum and zoomAt uses its default 10% clamp too. An attempt to zoom out through the field can therefore enlarge the view to 10%. The field should respect the range reached by Fit page and avoid reversing the requested direction.
- evidence: read
- severity: low
- fix: apps/chart/src/toolbar/ChartToolbar.tsx, apps/chart/src/toolbar/toolbarAssets.ts
- size: function
- cause: typed zoom uses a higher minimum than fit
- confidence: likely

## A square custom page drops the chosen orientation
- where: apps/chart/src/pages/PageSetupDialog.tsx:29 (SetupDialog)
- scenario: Set the custom width and height to 800, choose Landscape, then select US Letter. The custom orientation handler recalculates orientation from the unchanged square dimensions and immediately resets the picker to Portrait. US Letter then opens in portrait despite the Landscape choice.
- evidence: read
- severity: low
- fix: apps/chart/src/pages/PageSetupDialog.tsx
- size: line
- cause: explicit orientation replaced by dimension inference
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

<!-- done: 6 findings, files read: 46 -->
