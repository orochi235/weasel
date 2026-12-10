---
'@weasel-js/labkit': patch
---

Pressing Enter on a palette item places nothing while its canvas is collapsed, as `display: none` collapses it, rather than dropping it at the canvas's top-left corner.

<!-- entry: fix -->
