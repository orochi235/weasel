## A pending file load can overwrite a chart restored by Undo
- where: apps/chart/src/chartPersistence.ts:86 (loadLatestChart)
- scenario: Create a new chart over an existing chart, select a file to open or import, then undo New while the file read is pending. Undo restores the old chart through history replay. The eventual file result still replaces that chart, even though the user has since replaced it by undoing New.
- evidence: read
- severity: medium
- fix: apps/chart/src/useReplacedCount.ts
- size: function
- cause: load invalidation only runs for forward replacement helpers
- confidence: likely

## Page fitting clips ordinary large pages in a short workspace
- where: apps/chart/src/pages/useFittedView.ts:30 (useFittedView)
- scenario: Choose landscape A3 in Page Setup and recenter with a 140-pixel-high canvas workspace, as when the browser is tiled into a short window. The 1123-unit page needs a scale of about 0.082 to leave the specified 24 pixels on both sides vertically. The fit clamps at 0.1 and loses that padding. At a workspace height of 110 pixels it clips the paper itself. Clicking the page tab hits the same floor through useChartPages. Both paths should fit the requested page within the available canvas.
- evidence: read
- severity: low
- fix: apps/chart/src/pages/useChartPages.ts
- size: function
- cause: fitting inherits the generic zoom floor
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

<!-- done: 2 findings, files read: 16 -->
