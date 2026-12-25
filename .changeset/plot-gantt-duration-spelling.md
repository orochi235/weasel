---
"@weasel-js/plot": minor
"@weasel-js/diagram-formats": patch
---

A gantt duration whose plain text would read as a date in the chart's format, such as `2027d` under `YYYY[d]`, is written `2027.0d` by the End column and the Mermaid writer, so it reads back as the duration.

`formatGanttEnd` takes the chart's date format as a second argument: `formatGanttEnd(end, dateFormat)`.

<!-- entry: fix api -->
