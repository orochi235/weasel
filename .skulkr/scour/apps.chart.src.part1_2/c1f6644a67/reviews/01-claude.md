# Findings: apps.chart.src.part1_2

No defect I would defend to a fixer turned up in the listed files. Checked and cleared:

- Page Setup (`choose`, `resized`, `turned`, `setupOf`): orientation and paper round-trip, and a custom size keeps its dimensions.
- `ChartPageStrip`: the dialog closes when its page goes away. The add button's template lookup always finds one, because `PAGE_TEMPLATES` holds every `DIAGRAM_TYPES` id.
- `addChartPage`: `addStencilGroup` does nothing for a group already shown, so adding a page twice does not duplicate groups.
- `exportChart` and `FormatExport`: `writtenPage` and `scenePageKinds` read the same pages as `pages.shown`, so the lookup can't miss. `WriteOptions.page` is ignored by multi-page formats.
- `importChart`: `documentSpecs` writes the theme into the doc. A document with no pages is given `CHART_PAGES`.
- `chartOf`: the default theme applies only where the saved doc names none.
- `useFittedView`: when the fitted page is deleted, the view falls back to the first page.
- `prefs.ts`, `modes.ts`, `menuBar.ts`, `main.tsx`, icons and `page.css` (loaded from `index.html`): nothing found.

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
