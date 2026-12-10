# apps.chart.src.part2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: stencil drops, templates, browser test helpers, theme and style editing, toolbar, diagram wiring, and snapping.

## Findings

1. **Canceling a theme color edit can discard intervening chart changes.** The color field delegates cancellation to `useThemeEdit` (`apps/chart/src/theme/themeFields.tsx:12`). The first preview records the scene's history index, and cancellation jumps back to that index and drops the entire redo tail (`apps/chart/src/theme/useThemeEdit.ts:31`, `:73`). If another scene edit commits after the preview, such as a pending chart import completing, cancellation undoes that edit too and removes it from redo history.
