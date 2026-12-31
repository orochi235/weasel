---
"@weasel-js/core": minor
---

Streamed scenes limit wide views to the cells nearest the center.

The default cap is 4,096 cells. Set `maxWantedCells` to change it and read `stats().capped` to tell when the stream omitted cells.

<!-- entry: rank=10 api fix -->
