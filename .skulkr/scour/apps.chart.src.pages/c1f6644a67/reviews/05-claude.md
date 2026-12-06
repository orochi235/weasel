# Findings: apps.chart.src.part1_2

No defects I would defend to a fixer. Paths checked against their callees and found sound:

- `ChartPageStrip` onAdd's `getOwn(PAGE_TEMPLATES, diagramTypeOf(scene).id)!`: `diagramTypeOf` always answers a
  `DIAGRAM_TYPES` entry (FLOWCHART_TYPE fallback), and `PAGE_TEMPLATES` holds a graph template under every type id.
- `exportChart` / `FormatExport.enabled`: `writtenPage` and `scenePageKinds` both read an absent page as the first, so
  the enabled check and the write agree.
- `addChartPage`: `addStencilGroup` is idempotent, so repeated adds don't duplicate groups.
- `replaceChartWithDocument`: `documentSpecs` writes the theme into `drawn.doc`, so an import without a theme still
  carries the chart default.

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
