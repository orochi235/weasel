# Findings: apps.chart.src.part1_2

No defects found. Checked: PAGE_TEMPLATES covers every DIAGRAM_TYPES id (tab add button's `!`), `writtenPage`/`WriteOptions.page`
semantics for one-page vs whole-document writers, `documentSpecs` writing the theme doc value on import, `addDocumentScene`
replacing pages and doc, `PlacedPage.index`, `DocPages.removable` refusing the last page (so export/setup commands always
have a shown page), paper sizes at 96 dpi, `setupOf`/`paperSize`/`turned` round-trips, and `useFittedView` re-rendering via
`useChartPages`' subscription.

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
apps/chart/src/pages/pageCommands.ts
apps/chart/src/pages/pageSizes.ts
apps/chart/src/pages/useChartPages.ts
apps/chart/src/pages/useFittedView.ts
apps/chart/src/prefs.ts

<!-- done: 0 findings, files read: 17 -->
