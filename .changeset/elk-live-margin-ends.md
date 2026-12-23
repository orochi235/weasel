---
'@weasel-js/diagram-elk': patch
---

`elkPlanner` in a live run or `DiagramView.layout` ends routes on a margin node's box and picks its ports, as `elkPlan` called directly does.

<!-- entry: fix -->
