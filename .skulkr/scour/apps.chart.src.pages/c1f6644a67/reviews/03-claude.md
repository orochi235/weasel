# Findings: apps.chart.src.part1_2

No defects I would defend to the fixer. Paths traced and found sound: the export page name index (`page.index` vs
`doc.pages.indexOf(writtenPage(...))`, both from the same ordering), `scenePageKinds` with `{ page: undefined }`
(falls back to the first page, matching `writtenPage`), `PAGE_TEMPLATES` covering every `DIAGRAM_TYPES` id for the tab
add button, `addStencilGroup` being idempotent on a repeated add, Page Setup's paper/orientation/custom transitions
(`paperSize`, `turned`, `resized`, `setupOf`), the Delete Page `enabled` answer against `DocPages.removable`, and
`replaceChartWithDocument` falling back to `CHART_PAGES` when a document has no pages.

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
