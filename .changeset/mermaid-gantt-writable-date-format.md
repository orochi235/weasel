---
'@weasel-js/diagram-formats': patch
---

Writing a Mermaid gantt whose date format holds a comma, `#` or `;`, or reads a written duration as a date, writes the chart in `YYYY-MM-DD` (or to the millisecond, or `x`) with a warning, so every date and duration reads back.

<!-- entry: fix data -->
