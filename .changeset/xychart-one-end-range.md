---
'@weasel-js/diagram-formats': patch
---

Exporting an XY chart to Mermaid keeps a y axis bound set at one end only, writing the other end as the value the chart is drawn at, so it reads back with the same range.

<!-- entry: fix -->
