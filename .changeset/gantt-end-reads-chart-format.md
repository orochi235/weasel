---
"@weasel-js/plot": minor
---

`parseGanttEnd` takes the chart's `dateFormat` and reads text that is a date in it as that date before trying a duration, so the End column keeps `2027d` a date under `YYYY[d]`.

<!-- entry: api fix -->
