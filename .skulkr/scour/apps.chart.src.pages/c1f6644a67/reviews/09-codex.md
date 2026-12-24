## A pending file load can replace a chart after Undo or Redo has restored a different chart
- where: apps/chart/src/chartPersistence.ts:86 (loadLatestChart)
- scenario: Create a new chart, start opening or importing a large file, then undo New while the file is still being read. Undo restores the previous chart, but it leaves the selection token current, so the delayed load replaces that restored chart. Direct replacements invalidate pending loads, while history navigation across a replacement leaves them live.
- evidence: read
- severity: medium
- fix: apps/chart/src/useReplacedCount.ts
- size: function
- cause: chart replacement through history bypasses load invalidation
- confidence: sure

## Reordering two pages can switch the canvas to the other page
- where: apps/chart/src/pages/useChartPages.ts:33 (useChartPages)
- scenario: Create two equal-size pages, click the second tab, then drag that tab ahead of the first. The page run swaps their world positions, but the chart keeps the view coordinates from the tab click. The first page now occupies that position, so the canvas switches away from the page being reordered. The page in view should follow its new position.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useFittedView.ts, packages/editor/src/usePages.ts
- size: function
- cause: the page visit stores an absolute view that survives a page layout change
- confidence: sure

## Fitting a large custom page can leave much of it outside the viewport
- where: apps/chart/src/pages/useFittedView.ts:30 (useFittedView)
- scenario: Set a Custom page to 10,000 by 8,000 chart units, then recenter it in an 800 by 600 workspace. The default minimum zoom of 0.1 produces a 1,000 by 800 screen rectangle. The fit needs a smaller zoom to show the whole page with its padding. Tab navigation inherits the same floor from useChartPages.
- evidence: read
- severity: medium
- fix: apps/chart/src/pages/useChartPages.ts
- size: function
- cause: default zoom floor used for unrestricted custom paper
- confidence: sure

## A square custom page can show an orientation that immediately disappears after Apply
- where: apps/chart/src/pages/PageSetupDialog.tsx:30 (SetupDialog)
- scenario: Set a custom page to 800 by 800, choose Landscape, apply, and reopen Page Setup. The dialog initially accepts Landscape even though the dimensions remain square, and reopening displays Portrait because orientationOf classifies square pages as portrait. The orientation control should use a consistent answer for a square page.
- evidence: read
- severity: low
- size: line
- cause: explicit orientation state disagrees with orientation derived from dimensions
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
