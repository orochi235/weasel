# apps.chart.src.part1_2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: chart persistence, import and export, app startup, menus and modes, page controls, preferences, and save reporting.

## Findings

1. **An earlier import can replace the chart after a newer import completes.** The Import command starts an asynchronous operation each time it runs (`apps/chart/src/importExport.tsx:73`). Each operation waits for the file read and format reader before replacing the live chart (`:31`), with no pending-command guard or ordering check. If a later import finishes first, the earlier one can still replace it afterward, leaving the older choice visible. Each replacement is recorded in undo history.
