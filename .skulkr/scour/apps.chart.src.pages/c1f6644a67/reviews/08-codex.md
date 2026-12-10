# apps.chart.src.part1_2 — Codex single pass

Reviewed Weasel main at 04f4b297dfaacb007340a2ce7a6b3293d76657fa. Static review of chart persistence, import and export, page controls, modes, and preferences.

## Page Setup can apply a stale size to a replacement page

`apps/chart/src/pages/ChartPageStrip.tsx:18` keeps a Page Setup target open as long as a page with the same ID exists. `apps/chart/src/pages/PageSetupDialog.tsx:28` initializes the draft size only at mount. If a pending file load replaces the chart while Page Setup is open and reuses the target's ID, the dialog keeps the old size draft but Apply resizes the new chart's page. Close the setup dialog when the document is replaced, including when the incoming chart reuses the page ID.

## Single-page exports can report omissions from unrelated pages

`apps/chart/src/importExport.tsx:41` gathers document conversion warnings for the entire scene before choosing the output page. The returned warning list includes those warnings without checking the selected page. For example, a plot left out of a different page can trigger an omission warning when the user exports the current page as DOT, even though that other page is outside the export scope. Scope conversion diagnostics to the written page for single-page formats.
