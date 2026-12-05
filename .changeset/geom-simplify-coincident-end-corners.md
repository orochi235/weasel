---
'@weasel-js/geom': patch
---

`simplifyPath` keeps the corner setting stored on an open subpath's first or last anchor when the anchor beside it sits on the same point, where the start took the next anchor's setting and the end the one before's.

<!-- entry: fix -->
