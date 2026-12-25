---
"@weasel-js/plot": major
---

Changing a gantt's date format is refused when the new format cannot write one of the chart's dates as the same instant, so the change never moves a task.

`setGanttDateFormat` returns the chart unchanged in that case, as the Date format field does; drop or edit the date the new format cannot hold first.

<!-- entry: breaking fix -->
