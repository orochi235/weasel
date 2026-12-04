---
'@weasel-js/plot': minor
---

Double-clicking a gantt task name inside its bar, or other chart text inside a draggable mark, opens it for editing. The handle a drag takes there no longer swallows the double-click; `createPlotEditingContribution` binds it to the new `plot.editTextAt` action (`EDIT_PLOT_TEXT_AT_ACTION_ID`).

<!-- entry: fix api -->
