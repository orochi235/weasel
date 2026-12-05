---
"@weasel-js/diagram": patch
---

`fitDiagram`, a `DiagramView`'s opening fit and a `bounded` view's bounds take in port labels drawn outside a node's box and edge labels, so a fit no longer cuts them off and a bounded view can pan to them.

<!-- entry: fix -->
