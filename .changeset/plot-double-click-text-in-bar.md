---
'@weasel-js/plot': minor
---

Double-clicking a chart's text inside a draggable mark, such as a gantt task name inside its bar or a timeline period label inside its box, opens it for editing in place. The handle a drag takes there no longer swallows the double-click; `createPlotEditingContribution` binds it to the new `plot.editTextAt` action (`EDIT_PLOT_TEXT_AT_ACTION_ID`).

<!-- entry: fix api -->
