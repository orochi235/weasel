## Undoing a chart replacement leaves an older pending import free to overwrite the restored chart
- where: apps/chart/src/chartPersistence.ts:86 (loadLatestChart)
- scenario: Create a new chart, select a diagram file to import, and undo New while its file text is still being read. Undo restores the previous chart through history without changing the load token, so the import replaces that restored chart when the read finishes. A whole-chart replacement through undo should supersede the pending load just as a direct New does.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/useReplacedCount.ts
- size: function
- cause: load invalidation only runs in direct replacement helpers
- confidence: sure

## Fit to Page clips large custom pages in ordinary workspace sizes
- where: apps/chart/src/pages/useFittedView.ts:30 (useFittedView)
- scenario: Set a custom page to 8000 by 500 chart units and invoke the viewport's recenter command with a 600-pixel-wide workspace. Containing the page requires a scale at or below 0.069 with the requested padding. The default 0.1 minimum makes the page 800 pixels wide, clipping it even without padding. Clicking the page tab uses the same minimum through useChartPages.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts
- size: function
- cause: page fitting inherits the general viewport minimum zoom
- confidence: sure

## Square custom pages lose their chosen orientation on Apply
- where: apps/chart/src/pages/PageSetupDialog.tsx:30 (SetupDialog)
- scenario: Open Page Setup for a square custom page, select Landscape, apply, and reopen. The dialog accepted Landscape, yet turning a square leaves its dimensions unchanged and Apply saves only those dimensions. Reopening derives Portrait. The orientation control should reflect that a square has no distinct landscape dimensions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: orientation state can disagree with the dimensions it saves
- confidence: sure

## The export function accepts formats that cannot write
- where: apps/chart/src/importExport.tsx:47 (exportChart)
- scenario: Call the exported function with a DiagramFormat implementing only read. The declared format type explicitly permits a missing writer, and the call typechecks, but invoking the missing writer throws a TypeError. The function's input type should require a writer, with the menu's existing filter narrowing to that type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the parameter type accepts read-only formats
- confidence: sure

## Files read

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

<!-- done: 4 findings, files read: 16 -->
