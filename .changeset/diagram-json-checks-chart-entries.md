---
'@weasel-js/diagram-formats': patch
---

Opening a Diagram JSON file whose chart entries lack a field the chart is drawn from, such as a pie slice with no value, reports which list is damaged rather than opening a page that cannot render.

<!-- entry: fix -->
