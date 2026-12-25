---
'@weasel-js/ui-canvas': minor
---

`PlotDataPanel` shows a rejected cell edit on its cell, and a rejected insert, removal or move under its own table

`PlotTableViewProps.edit` is called with a third argument, a `PlotEditAt` naming where the edit was made, and `PlotTableView` takes `error` (a `PlotEditError`) to show and `path`, the keys of the tables it sits under. An `edit` written for two arguments still type-checks.

<!-- entry: fix api -->
