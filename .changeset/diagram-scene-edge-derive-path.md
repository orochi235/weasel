---
'@weasel-js/diagram': minor
---

`diagramScene` takes `edgeDerivePath`, the path every edge is drawn with, and `DiagramView`'s `portOptions` takes it for the connect preview.

A host whose connect sets `showsPort`, `read` or `routers` builds one `edgeDerivePath({ … })` over them and passes it to both, so a body end lands on the port its preview showed.

<!-- entry: api -->
