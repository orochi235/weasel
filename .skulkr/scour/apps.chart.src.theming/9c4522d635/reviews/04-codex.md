# apps.chart.src.part2 — Codex single pass

Reviewed Weasel main at 04f4b297dfaacb007340a2ce7a6b3293d76657fa. Static review of chart styling, theme edits, template selection, toolbar and snapping, stencil drops, and diagram integration.

## Canceling a theme preview can discard intervening edits

`apps/chart/src/theme/useThemeEdit.ts:78` rolls back to a saved global history index and drops the entire redo branch. The preview owns its coalesced theme changes, but it does not own other chart actions recorded after that history index. If another edit is recorded before the theme preview is canceled, Cancel rolls it back too and removes the ability to redo it. Cancel should revert the preview alone, or settle the preview before unrelated history mutations.
