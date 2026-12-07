---
'@weasel-js/editing': patch
---

The select tool's default range over a bare adapter reads `getView`, so it boxes a node on a parallax layer where it is painted, as a click picks it.

<!-- entry: fix -->
