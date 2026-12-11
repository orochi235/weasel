---
'@weasel-js/ui-canvas': patch
---

`PlotDataPanel` no longer holds on to the chart data of every row insert, removal, or move a host declines while it keeps the same `data`.

<!-- entry: fix perf -->
