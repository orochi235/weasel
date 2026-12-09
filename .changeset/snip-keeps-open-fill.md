---
'@weasel-js/geom': patch
---

`snipPathAt` keeps the path's `openFill` when the snip leaves nothing, so a contour drawn on into the empty result fills as the path said.

<!-- entry: fix -->
