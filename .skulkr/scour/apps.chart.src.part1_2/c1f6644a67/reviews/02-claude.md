# Findings: apps.chart.src.part1_2

No defects found. Traced: `usePages.add`/`step`/`removable` (packages/editor/src/usePages.ts), `writtenPage`
(packages/diagram-formats/src/document.ts), `scenePageKinds` (pageKinds.ts), `PAGE_TEMPLATES`/`graphTemplate`
(templates/catalog.ts, so the tab strip's `getOwn(...)!` always resolves, since `diagramTypeOf` falls back to a
listed type), `addTemplatePage`, `diagramTypeOf`, `placedPagesOf`.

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
