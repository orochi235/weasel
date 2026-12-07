---
'@weasel-js/geom': patch
---

Expanding a path's corners keeps a line drawn back to its subpath's start as a line of its own, so a per-anchor array such as `vertexColors` keeps that anchor's value through `remapPerAnchor`.

<!-- entry: fix visual -->
