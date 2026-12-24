## Undoing a chart replacement leaves the view fitted to the replacement chart
- where: apps/chart/src/pages/useFittedView.ts:23 (useFittedView)
- scenario: Visit page 2 of a two-page chart, open another chart, then undo Open → Open calls fitTo(null) and clears the old view and page target. Undo restores the two-page chart but leaves the fit pointed at page 1. Redo likewise has no replacement-specific reset if the user pans after Undo, so the replacement can reopen at an unrelated view.
- evidence: read
- severity: medium
- fix: apps/chart/src/ChartWorkspace.tsx, apps/chart/src/useReplacedCount.ts
- size: design
- cause: View state resets only on direct replacement callbacks
- confidence: sure

## Fit Page and tab navigation crop wide custom pages
- where: apps/chart/src/pages/useFittedView.ts:30 (useFittedView)
- scenario: Set a page to 6000 world units wide in Page Setup, then fit it in a workspace 500 screen pixels wide → the default 0.1 minimum scale makes the page 600 pixels wide, so its edges are cut off. Selecting its tab has the same problem because useChartPages also leaves minScale unset.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts
- size: function
- cause: Page fit inherits the interactive minimum zoom
- confidence: sure

## Add Page uses the last sheet when the displayed fallback is the first sheet
- where: apps/chart/src/pages/AddPageDialog.tsx:15 (addChartPage)
- scenario: Make three pages with different sizes, navigate to the third, and delete it while the view is centered on it. In a workspace showing no remaining page at that view, usePages falls back to page 1 for shown. Page Setup and current-page export now target page 1. Add Page with a graph template inserts after page 2 and copies its size, although the dialog promises to add after the page in view and copy that page's size.
- evidence: read
- severity: low
- fix: packages/editor/src/usePages.ts
- size: function
- cause: Add uses the internal held page while other commands use shown
- confidence: sure

## A pending file load can overwrite a chart restored by Undo
- where: apps/chart/src/chartPersistence.ts:86 (loadLatestChart)
- scenario: Replace chart A with New Chart, select a file whose read is slow, and undo New Chart before the read finishes → Undo restores A through the history journal, bypassing both replacement helpers. The pending read still has the latest token and subsequently replaces the chart the user just restored. A direct New Chart during the same read invalidates the pending operation already.
- evidence: read
- severity: medium
- fix: apps/chart/src/useReplacedCount.ts
- size: function
- cause: Pending loads are invalidated only by direct replacement helpers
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
